#include "../include/synthesizer.h"

#include <cstring>

namespace {

// 2.048 amostras cobrem o maior bloco que o worklet pede (1.024) com folga.
const int SCRATCH_STRIDE = 2048;

// Bloco interno da convolucao: 512 -> FFT de 1.024 pontos, 6 particoes para
// 3.000 taps, sem atraso adicional.
const int CONV_BLOCK = 512;

// rand() do libc custa caro dentro do wasm e era chamado 2x por amostra.
// xorshift32 da o mesmo ruido branco bipolar por uma fracao do preco.
inline float fastBipolar() {
    static unsigned int s = 0x9e3779b9u;
    s ^= s << 13;
    s ^= s >> 17;
    s ^= s << 5;
    return ((float)((s >> 9) & 0x7FFFFF) * (2.0f / 8388608.0f)) - 1.0f;
}

}


#include "../include/utilities.h"
#include "../include/delta.h"

#include <cassert>
#include <cmath>

#undef min
#undef max

Synthesizer::Synthesizer() {
    m_inputChannels = nullptr;
    m_inputChannelCount = 0;
    m_scratchIn = nullptr;
    m_scratchConv = nullptr;
    m_inputBufferSize = 0;
    m_inputWriteOffset = 0.0;
    m_inputSamplesRead = 0;

    m_audioBufferSize = 0;

    m_inputSampleRate = 0.0;
    m_audioSampleRate = 0.0;

    m_lastInputSampleOffset = 0.0;

    m_run = true;
    m_thread = nullptr;
    m_filters = nullptr;
}

Synthesizer::~Synthesizer() {
    assert(m_inputChannels == nullptr);
    assert(m_thread == nullptr);
    assert(m_filters == nullptr);
}

void Synthesizer::initialize(const Parameters &p) {
    m_inputChannelCount = p.inputChannelCount;
    m_inputBufferSize = p.inputBufferSize;
    m_inputWriteOffset = p.inputBufferSize;
    m_audioBufferSize = p.audioBufferSize;
    m_inputSampleRate = p.inputSampleRate;
    m_audioSampleRate = p.audioSampleRate;
    m_audioParameters = p.initialAudioParameters;

    m_inputSamplesRead = 0;

    m_inputWriteOffset = 0;
    m_processed = true;

    m_audioBuffer.initialize(p.audioBufferSize);
    m_inputChannels = new InputChannel[p.inputChannelCount];
    for (int i = 0; i < p.inputChannelCount; ++i) {
        m_inputChannels[i].transferBuffer = new float[p.inputBufferSize];
        m_inputChannels[i].data.initialize(p.inputBufferSize);
    }

    m_filters = new ProcessingFilters[p.inputChannelCount];
    for (int i = 0; i < p.inputChannelCount; ++i) {
        m_filters[i].airNoiseLowPass.setCutoffFrequency(
            m_audioParameters.airNoiseFrequencyCutoff, m_audioSampleRate);

        m_filters[i].derivative.m_dt = 1 / m_audioSampleRate;

        m_filters[i].inputDcFilter.setCutoffFrequency(10.0);
        m_filters[i].inputDcFilter.m_dt = 1 / m_audioSampleRate;

        m_filters[i].jitterFilter.initialize(
            10,
            m_audioParameters.inputSampleNoiseFrequencyCutoff,
            m_audioSampleRate);

        m_filters[i].antialiasing.setCutoffFrequency(1900.0f, m_audioSampleRate);
    }

    m_scratchIn = new float[SCRATCH_STRIDE * p.inputChannelCount];
    m_scratchConv = new float[SCRATCH_STRIDE * p.inputChannelCount];
    memset(m_scratchIn, 0, sizeof(float) * SCRATCH_STRIDE * p.inputChannelCount);
    memset(m_scratchConv, 0, sizeof(float) * SCRATCH_STRIDE * p.inputChannelCount);

    m_levelingFilter.p_target = m_audioParameters.levelerTarget;
    m_levelingFilter.p_maxLevel = m_audioParameters.levelerMaxGain;
    m_levelingFilter.p_minLevel = m_audioParameters.levelerMinGain;
    m_antialiasing.setCutoffFrequency(m_audioSampleRate * 0.45f, m_audioSampleRate);

    for (int i = 0; i < m_audioBufferSize; ++i) {
        m_audioBuffer.write(0);
    }
}

void Synthesizer::initializeImpulseResponse(
    const int16_t *impulseResponse,
    unsigned int samples,
    float volume,
    int index)
{
    unsigned int clippedLength = 0;
    for (unsigned int i = 0; i < samples; ++i) {
        if (std::abs(impulseResponse[i]) > 100) {
            clippedLength = i + 1;
        }
    }

    // A convolucao e escalar: custo = taps x canais x amostras. Com 10.000 taps
    // (227 ms de cauda) isso custa ~30 ms por bloco de 1024 amostras no wasm e
    // nao cabe no tempo real. 3.000 taps (68 ms) mantem o timbre do escape e
    // joga a cauda de sala fora.
    // 3.000 taps de cauda (68 ms) mantem o timbre do escape; a convolucao roda
    // por FFT em blocos de 512, entao 3.000 taps custam ~1 ms por bloco em vez
    // dos ~7 ms da FIR circular.
    const unsigned int sampleCount = std::min(3000U, clippedLength);
    m_filters[index].convolution.initialize((int)sampleCount, CONV_BLOCK);
    for (unsigned int i = 0; i < sampleCount; ++i) {
        m_filters[index].convolution.impulseResponse()[i] =
            volume * impulseResponse[i] / INT16_MAX;
    }
    m_filters[index].convolution.prepare();
}

void Synthesizer::startAudioRenderingThread() {
    m_run = true;
    m_thread = new std::thread(&Synthesizer::audioRenderingThread, this);
}

void Synthesizer::endAudioRenderingThread() {
    if (m_thread != nullptr) {
        m_run = false;
        endInputBlock();

        m_thread->join();
        delete m_thread;

        m_thread = nullptr;
    }
}

void Synthesizer::destroy() {
    m_audioBuffer.destroy();

    for (int i = 0; i < m_inputChannelCount; ++i) {
        m_inputChannels[i].data.destroy();
        m_filters[i].convolution.destroy();
        delete[] m_inputChannels[i].transferBuffer;
        m_inputChannels[i].transferBuffer = nullptr;
    }

    delete[] m_scratchIn;
    m_scratchIn = nullptr;
    delete[] m_scratchConv;
    m_scratchConv = nullptr;

    delete[] m_inputChannels;
    delete[] m_filters;

    m_inputChannels = nullptr;
    m_filters = nullptr;

    m_inputChannelCount = 0;
}

int Synthesizer::readAudioOutput(int samples, int16_t *buffer) {
    std::lock_guard<std::mutex> lock(m_lock0);

    const int newDataLength = m_audioBuffer.size();
    if (newDataLength >= samples) {
        m_audioBuffer.readAndRemove(samples, buffer);
    }
    else {
        m_audioBuffer.readAndRemove(newDataLength, buffer);
        memset(
            buffer + newDataLength,
            0,
            sizeof(int16_t) * ((size_t)samples - newDataLength));
    }
    
    const int samplesConsumed = std::min(samples, newDataLength);

    return samplesConsumed;
}

void Synthesizer::waitProcessed() {
    {
        std::unique_lock<std::mutex> lk(m_lock0);
        m_cv0.wait(lk, [this] { return m_processed; });
    }
}

void Synthesizer::writeInput(const double *data) {
    m_inputWriteOffset += (double)m_audioSampleRate / m_inputSampleRate;
    if (m_inputWriteOffset >= (double)m_inputBufferSize) {
        m_inputWriteOffset -= (double)m_inputBufferSize;
    }

    for (int i = 0; i < m_inputChannelCount; ++i) {
        RingBuffer<float> &buffer = m_inputChannels[i].data;
        const double lastInputSample = m_inputChannels[i].lastInputSample;
        const size_t baseIndex = buffer.writeIndex();
        const double distance =
            inputDistance(m_inputWriteOffset, m_lastInputSampleOffset);
        double s =
            inputDistance(baseIndex, m_lastInputSampleOffset);
        for (; s <= distance; s += 1.0) {
            if (s >= m_inputBufferSize) s -= m_inputBufferSize;

            const double f = s / distance;
            const double sample = lastInputSample * (1 - f) + data[i] * f;

            buffer.write(m_filters[i].antialiasing.fast_f(static_cast<float>(sample)));
        }

        m_inputChannels[i].lastInputSample = data[i];
    }

    m_lastInputSampleOffset = m_inputWriteOffset;
}

void Synthesizer::endInputBlock() {
    std::unique_lock<std::mutex> lk(m_inputLock); 

    for (int i = 0; i < m_inputChannelCount; ++i) {
        m_inputChannels[i].data.removeBeginning(m_inputSamplesRead);
    }

    if (m_inputChannelCount != 0) {
        m_latency = m_inputChannels[0].data.size();
    }
    
    m_inputSamplesRead = 0;
    m_processed = false;

    lk.unlock();
    m_cv0.notify_one();
}

void Synthesizer::audioRenderingThread() {
    while (m_run) {
        renderAudio();
    }
}

#undef max
void Synthesizer::renderAudio() {
    std::unique_lock<std::mutex> lk0(m_lock0);

    m_cv0.wait(lk0, [this] {
        const bool inputAvailable =
            m_inputChannels[0].data.size() > 0
            && m_audioBuffer.size() < 2000;
        return !m_run || (inputAvailable && !m_processed);
    });

    const int n = std::min(
        std::max(0, 2000 - (int)m_audioBuffer.size()),
        (int)m_inputChannels[0].data.size());

    for (int i = 0; i < m_inputChannelCount; ++i) {
        m_inputChannels[i].data.read(n, m_inputChannels[i].transferBuffer);
    }
    
    m_inputSamplesRead = n;
    m_processed = true;

    lk0.unlock();

    renderBlock(n);

    m_cv0.notify_one();
}


int Synthesizer::renderAudioDirect() {
    // Sem thread e sem condition_variable: o chamador (AudioWorklet) dita o ritmo.
    if (m_inputChannels[0].data.size() <= 0) return 0;

    const int n = std::min(
        std::max(0, 2000 - (int)m_audioBuffer.size()),
        (int)m_inputChannels[0].data.size());

    if (n <= 0) return 0;

    for (int i = 0; i < m_inputChannelCount; ++i) {
        m_inputChannels[i].data.read(n, m_inputChannels[i].transferBuffer);
    }
    m_inputSamplesRead = n;

    renderBlock(n);

    return n;
}

double Synthesizer::getLatency() const {
    return (double)m_latency / m_audioSampleRate;
}

int Synthesizer::inputDelta(int s1, int s0) const {
    return (s1 < s0)
        ? m_inputBufferSize - s0 + s1
        : s1 - s0;
}

double Synthesizer::inputDistance(double s1, double s0) const {
    return (s1 < s0)
        ? (double)m_inputBufferSize - s0 + s1
        : s1 - s0;
}

void Synthesizer::setInputSampleRate(double sampleRate) {
    if (sampleRate != m_inputSampleRate) {
        std::lock_guard<std::mutex> lock(m_lock0);
        m_inputSampleRate = sampleRate;
    }
}

// Pipeline por bloco: (1) filtros por amostra de entrada -> v_in,
// (2) convolucao FFT da resposta do escape, (3) mixagem + leveler + clamp.
void Synthesizer::renderBlock(int n) {
    if (n <= 0) {
        return;
    }

    const AudioParameters p = m_audioParameters;

    for (int i = 0; i < m_inputChannelCount; ++i) {
        m_filters[i].airNoiseLowPass.setCutoffFrequency(
            static_cast<float>(p.airNoiseFrequencyCutoff), m_audioSampleRate);
        m_filters[i].jitterFilter.setJitterScale(p.inputSampleNoise);

        const float *src = m_inputChannels[i].transferBuffer;
        float *vIn = m_scratchIn + i * SCRATCH_STRIDE;
        float *cOut = m_scratchConv + i * SCRATCH_STRIDE;

        for (int k = 0; k < n; ++k) {
            const float f_in = m_filters[i].jitterFilter.fast_f(src[k]);
            const float f_dc = m_filters[i].inputDcFilter.fast_f(f_in);
            const float f = f_in - f_dc;
            const float f_p = m_filters[i].derivative.f(f_in);

            const float noise = fastBipolar();
            const float r = m_filters[i].airNoiseLowPass.fast_f(noise);
            const float r_mixed = p.airNoise * r + (1.0f - p.airNoise);

            float v = f_p * p.dF_F_mix + f * r_mixed * (1.0f - p.dF_F_mix);
            if (std::fpclassify(v) == FP_SUBNORMAL) {
                v = 0.0f;
            }

            vIn[k] = v;
        }

        m_filters[i].convolution.process(vIn, cOut, n);
    }

    m_levelingFilter.p_target = p.levelerTarget;

    for (int k = 0; k < n; ++k) {
        float signal = 0.0f;
        for (int i = 0; i < m_inputChannelCount; ++i) {
            const float v_in = m_scratchIn[i * SCRATCH_STRIDE + k];
            const float conv = m_scratchConv[i * SCRATCH_STRIDE + k];
            signal += p.convolution * conv + (1.0f - p.convolution) * v_in;
        }

        signal = m_antialiasing.fast_f(signal);

        const float v_leveled = m_levelingFilter.f(signal) * p.volume;
        int r_int = (int)std::lroundf(v_leveled);
        if (r_int > INT16_MAX) {
            r_int = INT16_MAX;
        }
        else if (r_int < INT16_MIN) {
            r_int = INT16_MIN;
        }

        m_audioBuffer.write((int16_t)r_int);
    }
}

double Synthesizer::getLevelerGain() {
    std::lock_guard<std::mutex> lock(m_lock0);
    return m_levelingFilter.getAttenuation();
}

Synthesizer::AudioParameters Synthesizer::getAudioParameters() {
    std::lock_guard<std::mutex> lock(m_lock0);
    return m_audioParameters;
}

void Synthesizer::setAudioParameters(const AudioParameters &params) {
    std::lock_guard<std::mutex> lock(m_lock0);
    m_audioParameters = params;
}
