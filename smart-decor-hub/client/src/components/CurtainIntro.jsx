import React, { useEffect, useState } from "react";

const SESSION_KEY = "bhd_curtain_intro_seen";

const pleatGradient =
  "repeating-linear-gradient(90deg, #3b0707 0%, #6b1111 4%, #991b1b 8%, #b91c1c 11%, #7f1d1d 14%, #450a0a 18%)";

const CurtainIntro = () => {
  const [stage, setStage] = useState("check"); // check | closed | opening | done

  useEffect(() => {
    try {
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const alreadySeen =
        typeof sessionStorage !== "undefined" &&
        sessionStorage.getItem(SESSION_KEY) === "1";

      if (reducedMotion || alreadySeen) {
        setStage("done");
        return;
      }

      sessionStorage.setItem(SESSION_KEY, "1");
      setStage("closed");

      const openTimer = setTimeout(() => setStage("opening"), 320);
      const doneTimer = setTimeout(() => setStage("done"), 1950);

      return () => {
        clearTimeout(openTimer);
        clearTimeout(doneTimer);
      };
    } catch {
      setStage("done");
    }
  }, []);

  if (stage === "check" || stage === "done") return null;

  const isOpening = stage === "opening";

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden select-none ${
        isOpening ? "pointer-events-none" : "pointer-events-auto"
      }`}
      role="presentation"
      aria-hidden="true"
    >
      {/* Top brass curtain rod */}
      <div
        className={`absolute top-0 inset-x-0 h-4 z-30 transition-opacity duration-500 ${
          isOpening ? "opacity-0" : "opacity-100"
        }`}
        style={{
          background:
            "linear-gradient(180deg, #fef3c7 0%, #b45309 45%, #78350f 100%)",
          boxShadow: "0 6px 18px rgba(0,0,0,0.45)",
        }}
      />

      {/* Ambient light burst from center as curtains part */}
      <div
        className="absolute inset-0 z-10 transition-opacity duration-1000"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(254,243,199,0.42) 0%, rgba(254,243,199,0.0) 65%)",
          opacity: isOpening ? 0 : 0.7,
        }}
      />

      {/* Left curtain panel */}
      <div
        className="absolute top-0 left-0 w-1/2 h-full z-20 will-change-transform"
        style={{
          backgroundImage: pleatGradient,
          transformOrigin: "left center",
          transform: isOpening
            ? "translateX(-92%) scaleX(0.38)"
            : "translateX(0%) scaleX(1)",
          transition: isOpening
            ? "transform 1.45s cubic-bezier(0.22, 1, 0.36, 1)"
            : "none",
          boxShadow: "inset -28px 0 55px rgba(0,0,0,0.55), 14px 0 40px rgba(0,0,0,0.45)",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0.28) 100%)",
          }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-2.5"
          style={{
            background:
              "linear-gradient(90deg, #92400e 0%, #fbbf24 50%, #92400e 100%)",
            opacity: 0.75,
          }}
        />
      </div>

      {/* Right curtain panel */}
      <div
        className="absolute top-0 right-0 w-1/2 h-full z-20 will-change-transform"
        style={{
          backgroundImage: pleatGradient,
          transformOrigin: "right center",
          transform: isOpening
            ? "translateX(92%) scaleX(0.38)"
            : "translateX(0%) scaleX(1)",
          transition: isOpening
            ? "transform 1.45s cubic-bezier(0.22, 1, 0.36, 1)"
            : "none",
          boxShadow: "inset 28px 0 55px rgba(0,0,0,0.55), -14px 0 40px rgba(0,0,0,0.45)",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0.28) 100%)",
          }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-2.5"
          style={{
            background:
              "linear-gradient(90deg, #92400e 0%, #fbbf24 50%, #92400e 100%)",
            opacity: 0.75,
          }}
        />
      </div>

      {/* Center brand emblem */}
      <div
        className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-6 transition-all duration-500"
        style={{
          opacity: isOpening ? 0 : 1,
          transform: isOpening ? "scale(0.95)" : "scale(1)",
        }}
      >
        <span className="text-[11px] uppercase tracking-[0.35em] text-amber-200/90 font-semibold mb-2">
          Hosur, Tamil Nadu
        </span>
        <span className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight drop-shadow-lg">
          BEST HOME DECORS
        </span>
        <span className="text-xs sm:text-sm text-amber-100/80 mt-2 tracking-wide">
          Custom Curtains • Blinds • Mosquito Nets
        </span>
      </div>

      {/* Discrete skip control */}
      {!isOpening && (
        <button
          type="button"
          onClick={() => setStage("done")}
          aria-label="Skip intro animation"
          className="pointer-events-auto absolute bottom-6 right-6 z-40 text-xs font-semibold text-white/80 hover:text-white bg-black/35 hover:bg-black/55 px-4 py-2 rounded-full border border-white/25 backdrop-blur-sm transition-colors"
        >
          Skip Intro
        </button>
      )}
    </div>
  );
};

export default CurtainIntro;
