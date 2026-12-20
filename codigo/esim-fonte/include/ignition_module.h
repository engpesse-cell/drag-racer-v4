#ifndef ATG_ENGINE_SIM_IGNITION_MODULE_H
#define ATG_ENGINE_SIM_IGNITION_MODULE_H

#include "part.h"

#include "crankshaft.h"
#include "function.h"
#include "units.h"

class IgnitionModule : public Part {
    public:
        struct Parameters {
            int cylinderCount;
            Crankshaft *crankshaft;
            Function *timingCurve;
            double revLimit = units::rpm(6000.0);
            double limiterDuration = 0.05 * units::sec;   // limitador de verdade: corte curto e repetido (braap), nao corte de largada de 0,5 s
        };

        struct SparkPlug {
            double angle = 0;
            bool ignitionEvent = false;
            bool enabled = false;
        };

    public:
        IgnitionModule();
        virtual ~IgnitionModule();

        virtual void destroy();

        void initialize(const Parameters &params);
        void setFiringOrder(int cylinderIndex, double angle);
        void reset();
        void update(double dt);

        bool getIgnitionEvent(int index) const;
        void resetIgnitionEvents();

        // --- controle em tempo real (port wasm): corte de cilindro, falha de
        // ignicao e limite de giro ajustavel
        void setCylinderEnabled(int i, bool e) {
            if (i >= 0 && i < m_cylinderCount) m_plugs[i].enabled = e;
        }
        bool getCylinderEnabled(int i) const {
            return (i >= 0 && i < m_cylinderCount) ? m_plugs[i].enabled : false;
        }
        void setRevLimit(double v) { m_revLimit = v; }
        // corte suave: em vez de matar todas as centelhas, corta metade dos
        // cilindros em rodizio. O motor continua girando com torque reduzido —
        // e com massa no circuito o giro cai em vez de morrer.
        void setSoftCut(bool v) { m_softCut = v; }
        bool getSoftCut() const { return m_softCut; }
        void setTimingOffset(double v) { m_timingOffset = v; }
        double getTimingOffset() const { return m_timingOffset; }
        double getRevLimit() const { return m_revLimit; }
        bool sparkForCylinder(int i);

        double m_timingOffset = 0.0;   // avanco extra (rad) — preparacao
        double m_misfireChance = 0.0;
        unsigned int m_rng = 22222u;

        double getTimingAdvance();

        bool m_enabled;

    protected:
        SparkPlug *getPlug(int i);

        Function *m_timingCurve;
        SparkPlug *m_plugs;
        Crankshaft *m_crankshaft;
        int m_cylinderCount;

        double m_lastCrankshaftAngle;
        double m_revLimit;
        double m_revLimitTimer;
        bool m_softCut = true;
        int m_cutRotator = 0;
        double m_limiterDuration;
};

#endif /* ATG_ENGINE_SIM_IGNITION_MODULE_H */
