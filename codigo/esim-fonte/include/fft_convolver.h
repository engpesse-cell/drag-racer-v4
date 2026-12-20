#ifndef ATG_ENGINE_SIM_FFT_CONVOLVER_H
#define ATG_ENGINE_SIM_FFT_CONVOLVER_H

/*
 * Convolucao por FFT com particoes uniformes (overlap-add).
 *
 * A FIR circular original do engine-sim custa taps x amostras: com 3.000 taps
 * a 48 kHz sao 144 M multiplicacoes por segundo por canal. Dentro do wasm isso
 * come 6-8 ms de um bloco de 1.024 amostras (orçamento de 21,3 ms) e o audio
 * engasga. Aqui a mesma resposta ao impulso e convoluida no dominio da
 * frequencia: 1 FFT direta + 1 inversa de 1024 pontos por bloco e uma soma de
 * particoes. Mesmo timbre, ~1/10 do custo.
 *
 * A saida nao tem atraso adicional de bloco: a primeira metade do resultado
 * sai na hora e a segunda metade (a cauda) e somada no bloco seguinte.
 */

class FFTConvolver {
    public:
        FFTConvolver();
        ~FFTConvolver();

        // taps: comprimento da resposta ao impulso. block: amostras por bloco
        // interno (potencia de 2, aqui 512 -> atraso zero e custo baixo).
        void initialize(int taps, int block);
        void destroy();

        // O chamador escreve a resposta aqui e depois chama prepare().
        float *impulseResponse() { return m_ir; }
        void prepare();

        void reset();

        // n <= block * 8. Pode ser chamado com qualquer n; internamente
        // acumula blocos de "block" amostras.
        void process(const float *in, float *out, int n);

    private:
        void flushBlock();
        void transform(float *re, float *im, bool inverse);
        void pushOut(float v);

        int m_taps;
        int m_block;
        int m_fft;
        int m_parts;

        float *m_ir;

        float *m_hRe;
        float *m_hIm;

        float *m_xRe;   // historico dos espectros de entrada (parts * fft)
        float *m_xIm;
        int m_head;

        float *m_yRe;
        float *m_yIm;

        float *m_twRe;
        float *m_twIm;
        int *m_rev;

        float *m_accum;
        int m_accumCount;

        float *m_tail;

        float *m_out;
        int m_outRead;
        int m_outWrite;
        int m_outCount;
        int m_outCapacity;
};

#endif /* ATG_ENGINE_SIM_FFT_CONVOLVER_H */
