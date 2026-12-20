#include "../include/fft_convolver.h"

#include <cmath>
#include <cstring>
#include <cstdlib>

namespace {

const float kTwoPi = 6.28318530717958647692f;

}

FFTConvolver::FFTConvolver() {
    m_taps = 0;
    m_block = 0;
    m_fft = 0;
    m_parts = 0;

    m_ir = nullptr;

    m_hRe = nullptr;
    m_hIm = nullptr;
    m_xRe = nullptr;
    m_xIm = nullptr;
    m_head = 0;

    m_yRe = nullptr;
    m_yIm = nullptr;

    m_twRe = nullptr;
    m_twIm = nullptr;
    m_rev = nullptr;

    m_accum = nullptr;
    m_accumCount = 0;

    m_tail = nullptr;

    m_out = nullptr;
    m_outRead = 0;
    m_outWrite = 0;
    m_outCount = 0;
    m_outCapacity = 0;
}

FFTConvolver::~FFTConvolver() {
    destroy();
}

void FFTConvolver::initialize(int taps, int block) {
    destroy();

    if (taps <= 0) {
        return;
    }

    if (block < 16) {
        block = 16;
    }

    m_taps = taps;
    m_block = block;
    m_fft = block * 2;
    m_parts = (taps + block - 1) / block;

    m_ir = new float[taps];
    memset(m_ir, 0, sizeof(float) * taps);

    m_hRe = new float[m_parts * m_fft];
    m_hIm = new float[m_parts * m_fft];
    memset(m_hRe, 0, sizeof(float) * m_parts * m_fft);
    memset(m_hIm, 0, sizeof(float) * m_parts * m_fft);

    m_xRe = new float[m_parts * m_fft];
    m_xIm = new float[m_parts * m_fft];
    memset(m_xRe, 0, sizeof(float) * m_parts * m_fft);
    memset(m_xIm, 0, sizeof(float) * m_parts * m_fft);
    m_head = 0;

    m_yRe = new float[m_fft];
    m_yIm = new float[m_fft];
    memset(m_yRe, 0, sizeof(float) * m_fft);
    memset(m_yIm, 0, sizeof(float) * m_fft);

    m_twRe = new float[m_fft / 2];
    m_twIm = new float[m_fft / 2];
    for (int i = 0; i < m_fft / 2; ++i) {
        const float a = -kTwoPi * (float)i / (float)m_fft;
        m_twRe[i] = std::cos(a);
        m_twIm[i] = std::sin(a);
    }

    m_rev = new int[m_fft];
    int bits = 0;
    while ((1 << bits) < m_fft) {
        ++bits;
    }
    for (int i = 0; i < m_fft; ++i) {
        int r = 0;
        for (int b = 0; b < bits; ++b) {
            if (i & (1 << b)) {
                r |= 1 << (bits - 1 - b);
            }
        }
        m_rev[i] = r;
    }

    m_accum = new float[m_block];
    memset(m_accum, 0, sizeof(float) * m_block);
    m_accumCount = 0;

    m_tail = new float[m_block];
    memset(m_tail, 0, sizeof(float) * m_block);

    m_outCapacity = m_block * 8;
    m_out = new float[m_outCapacity];
    memset(m_out, 0, sizeof(float) * m_outCapacity);
    m_outRead = 0;
    m_outWrite = 0;
    m_outCount = 0;
}

void FFTConvolver::destroy() {
    delete[] m_ir;      m_ir = nullptr;
    delete[] m_hRe;     m_hRe = nullptr;
    delete[] m_hIm;     m_hIm = nullptr;
    delete[] m_xRe;     m_xRe = nullptr;
    delete[] m_xIm;     m_xIm = nullptr;
    delete[] m_yRe;     m_yRe = nullptr;
    delete[] m_yIm;     m_yIm = nullptr;
    delete[] m_twRe;    m_twRe = nullptr;
    delete[] m_twIm;    m_twIm = nullptr;
    delete[] m_rev;     m_rev = nullptr;
    delete[] m_accum;   m_accum = nullptr;
    delete[] m_tail;    m_tail = nullptr;
    delete[] m_out;     m_out = nullptr;

    m_taps = 0;
    m_block = 0;
    m_fft = 0;
    m_parts = 0;
    m_accumCount = 0;
    m_outRead = 0;
    m_outWrite = 0;
    m_outCount = 0;
    m_outCapacity = 0;
    m_head = 0;
}

void FFTConvolver::prepare() {
    if (m_ir == nullptr || m_parts == 0) {
        return;
    }

    for (int p = 0; p < m_parts; ++p) {
        float *re = m_hRe + p * m_fft;
        float *im = m_hIm + p * m_fft;
        memset(re, 0, sizeof(float) * m_fft);
        memset(im, 0, sizeof(float) * m_fft);

        for (int i = 0; i < m_block; ++i) {
            const int idx = p * m_block + i;
            re[i] = (idx < m_taps) ? m_ir[idx] : 0.0f;
        }

        transform(re, im, false);
    }
}

void FFTConvolver::reset() {
    if (m_xRe != nullptr) {
        memset(m_xRe, 0, sizeof(float) * m_parts * m_fft);
        memset(m_xIm, 0, sizeof(float) * m_parts * m_fft);
    }
    if (m_tail != nullptr) {
        memset(m_tail, 0, sizeof(float) * m_block);
    }
    if (m_accum != nullptr) {
        memset(m_accum, 0, sizeof(float) * m_block);
    }
    m_accumCount = 0;
    m_outRead = 0;
    m_outWrite = 0;
    m_outCount = 0;
    m_head = 0;
}

void FFTConvolver::transform(float *re, float *im, bool inverse) {
    const int n = m_fft;

    for (int i = 0; i < n; ++i) {
        const int j = m_rev[i];
        if (j > i) {
            const float tr = re[i]; re[i] = re[j]; re[j] = tr;
            const float ti = im[i]; im[i] = im[j]; im[j] = ti;
        }
    }

    for (int len = 2; len <= n; len <<= 1) {
        const int half = len >> 1;
        const int step = n / len;
        for (int base = 0; base < n; base += len) {
            float *ar = re + base;
            float *ai = im + base;
            for (int j = 0; j < half; ++j) {
                const int tw = j * step;
                const float wr = m_twRe[tw];
                const float wi = inverse ? -m_twIm[tw] : m_twIm[tw];
                const int b = j + half;
                const float xr = ar[b] * wr - ai[b] * wi;
                const float xi = ar[b] * wi + ai[b] * wr;
                ar[b] = ar[j] - xr;
                ai[b] = ai[j] - xi;
                ar[j] += xr;
                ai[j] += xi;
            }
        }
    }

    if (inverse) {
        const float s = 1.0f / (float)n;
        for (int i = 0; i < n; ++i) {
            re[i] *= s;
            im[i] *= s;
        }
    }
}

void FFTConvolver::pushOut(float v) {
    m_out[m_outWrite] = v;
    m_outWrite = (m_outWrite + 1) % m_outCapacity;
    if (m_outCount < m_outCapacity) {
        ++m_outCount;
    }
}

void FFTConvolver::flushBlock() {
    float *xr = m_xRe + m_head * m_fft;
    float *xi = m_xIm + m_head * m_fft;

    memset(xr, 0, sizeof(float) * m_fft);
    memset(xi, 0, sizeof(float) * m_fft);
    memcpy(xr, m_accum, sizeof(float) * m_block);

    transform(xr, xi, false);

    memset(m_yRe, 0, sizeof(float) * m_fft);
    memset(m_yIm, 0, sizeof(float) * m_fft);

    for (int p = 0; p < m_parts; ++p) {
        const int h = (m_head - p + m_parts) % m_parts;
        const float *pr = m_xRe + h * m_fft;
        const float *pi = m_xIm + h * m_fft;
        const float *hr = m_hRe + p * m_fft;
        const float *hi = m_hIm + p * m_fft;

        for (int i = 0; i < m_fft; ++i) {
            m_yRe[i] += hr[i] * pr[i] - hi[i] * pi[i];
            m_yIm[i] += hr[i] * pi[i] + hi[i] * pr[i];
        }
    }

    transform(m_yRe, m_yIm, true);

    for (int i = 0; i < m_block; ++i) {
        pushOut(m_yRe[i] + m_tail[i]);
        m_tail[i] = m_yRe[m_block + i];
    }

    m_head = (m_head + 1) % m_parts;
    m_accumCount = 0;
}

void FFTConvolver::process(const float *in, float *out, int n) {
    if (n <= 0) {
        return;
    }

    if (m_ir == nullptr) {
        memset(out, 0, sizeof(float) * n);
        return;
    }

    int ip = 0;
    int op = 0;
    int guard = 0;

    while (op < n && guard < 64) {
        ++guard;

        if (m_accumCount < m_block && ip < n) {
            int take = m_block - m_accumCount;
            if (take > n - ip) {
                take = n - ip;
            }
            memcpy(m_accum + m_accumCount, in + ip, sizeof(float) * take);
            m_accumCount += take;
            ip += take;
        }

        if (m_accumCount == m_block) {
            flushBlock();
        }

        while (m_outCount > 0 && op < n) {
            out[op++] = m_out[m_outRead];
            m_outRead = (m_outRead + 1) % m_outCapacity;
            --m_outCount;
        }

        if (ip >= n && m_outCount == 0 && m_accumCount < m_block) {
            while (op < n) {
                out[op++] = 0.0f;
            }
        }
    }

    while (op < n) {
        out[op++] = 0.0f;
    }
}
