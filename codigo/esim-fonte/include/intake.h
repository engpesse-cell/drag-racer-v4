#ifndef ATG_ENGINE_SIM_INTAKE_H
#define ATG_ENGINE_SIM_INTAKE_H

#include "part.h"

#include "gas_system.h"

class Intake : public Part {
    public:
        struct Parameters {
            // Plenum volume
            double volume;

            // Plenum dimensions
            double CrossSectionArea;

            // Input flow constant
            double InputFlowK;

            // Idle-circuit flow constant
            double IdleFlowK;

            // Flow rate from plenum to runner
            double RunnerFlowRate;

            // Molecular air fuel ratio (defaults to ideal for octane)
            double MolecularAfr = (25.0 / 2.0);

            // Throttle plate position at idle
            double IdleThrottlePlatePosition = 0.975;

            // Runner volume
            double RunnerLength = units::distance(4.0, units::inch);

            // Velocity decay factor
            double VelocityDecay = 0.5;
        };

    public:
        Intake();
        virtual ~Intake();

        void initialize(Parameters &params);
        virtual void destroy();

        void process(double dt);

        inline double getAfr() const { return m_molecularAfr; }
        inline void setAfr(double a) { if (a > 2.0 && a < 60.0) m_molecularAfr = a; }
        inline double getRunnerFlowRate() const { return m_runnerFlowRate; }
        inline double getThrottlePlatePosition() const { return m_idleThrottlePlatePosition * m_throttle; }
        inline double getRunnerLength() const { return m_runnerLength; }
        inline double getPlenumCrossSectionArea() const { return m_crossSectionArea; }
        inline double getVelocityDecay() const { return m_velocityDecay; }
        // sondas de diagnostico (fork do lab): constantes de vazao do corpo de borboleta
        inline double getInputFlowK() const { return m_inputFlowK; }
        inline double getIdleFlowK() const { return m_idleFlowK; }
        inline double getIdlePlate() const { return m_idleThrottlePlatePosition; }
        inline double getThrottleFactor() const { return m_throttle; }

        // ---- SOBREALIMENTACAO (18/11): pressao e temperatura A MONTANTE do corpo de
        // borboleta. Antes eram 1 atm / 25 C constantes dentro de process() — era isso que
        // impedia qualquer boost no modelo. Agora a saida do compressor/intercooler entra
        // por aqui; mais ar no plenum -> mais combustivel -> mais torque -> mais vazao de
        // escape -> mais turbina. O motor nao precisa de mais nada inventado.
        inline void setInletPressure(double p_pa) { if (p_pa > 5000.0 && p_pa < 500000.0) m_inletPressure = p_pa; }
        inline void setInletTemperature(double t_c) { if (t_c > -40.0 && t_c < 200.0) m_inletTempC = t_c; }
        inline double getInletPressure() const { return m_inletPressure; }
        inline double getInletTemperature() const { return m_inletTempC; }

        GasSystem m_system;
        double m_throttle;

        double m_flow;
        double m_flowRate;
        double m_totalFuelInjected;

    protected:
        double m_crossSectionArea;
        double m_inputFlowK;
        double m_idleFlowK;
        double m_runnerFlowRate;
        double m_molecularAfr;
        double m_idleThrottlePlatePosition;
        double m_runnerLength;
        double m_velocityDecay;

        // pressao/temperatura a montante (1 atm / 25 C = aspirado; boost entra por setInlet*)
        double m_inletPressure = 101325.0;
        double m_inletTempC = 25.0;

        GasSystem m_atmosphere;
};

#endif /* ATG_ENGINE_SIM_INTAKE_H */
