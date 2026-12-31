import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Sun, ArrowRight, SlidersHorizontal, Sparkles } from "lucide-react";

const SLAT_COUNT = 12;

const curtainPleats =
  "repeating-linear-gradient(90deg, #5c0f0f 0%, #8c1a1a 6%, #b91c1c 11%, #dc2626 14%, #7f1d1d 19%, #450a0a 24%)";

const InteractiveShowcase = () => {
  const [activeTab, setActiveTab] = useState("curtains"); // curtains | blinds | roller
  const [curtainOpen, setCurtainOpen] = useState(65); // 0 = closed, 100 = fully open
  const [blindHeight, setBlindHeight] = useState(72); // 0 = raised, 100 = lowered
  const [slatAngle, setSlatAngle] = useState(35); // 0 = closed, 90 = wide open
  const [rollerDrop, setRollerDrop] = useState(55); // 0 = rolled up, 100 = fully down

  // Light intensity entering the room (0..1)
  const lightLevel =
    activeTab === "curtains"
      ? 0.15 + (curtainOpen / 100) * 0.85
      : activeTab === "blinds"
      ? Math.max(0.12, (1 - blindHeight / 100) * 0.95 + (blindHeight / 100) * (slatAngle / 90) * 0.85)
      : 0.14 + (1 - rollerDrop / 100) * 0.86;

  const tabs = [
    { id: "curtains", label: "Custom Curtains", category: "Curtains" },
    { id: "blinds", label: "Venetian & Zebra Blinds", category: "Blinds" },
    { id: "roller", label: "Roller Blinds", category: "Blinds" },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="bg-gradient-to-br from-[#faf8f5] to-white border border-gray-100 rounded-3xl p-6 sm:p-10 lg:p-12 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="space-y-2 max-w-xl">
            <span className="section-heading inline-flex items-center gap-1.5">
              <Sparkles size={14} /> Interactive Showroom
            </span>
            <h2 className="font-bold text-3xl text-accent-charcoal leading-tight">
              Experience How Our Products Move & Control Light
            </h2>
            <p className="text-gray-600 text-sm sm:text-base">
              Test realistic curtain parting, slat tilting, and roller blind operation right here
              before booking your free measurement visit in Hosur.
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-2 bg-gray-100 p-1.5 rounded-2xl">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === tab.id
                    ? "bg-primary-700 text-white shadow-sm"
                    : "text-gray-600 hover:text-accent-charcoal"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
          {/* Interactive Window Stage */}
          <div className="lg:col-span-3">
            <div className="relative rounded-2xl p-4 sm:p-6 bg-gradient-to-b from-[#ede8e1] to-[#dcd4c8] border border-[#d6cdc0] shadow-inner">
              {/* Outer Window Frame */}
              <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden border-[8px] sm:border-[10px] border-white shadow-[inset_0_0_24px_rgba(0,0,0,0.22),0_12px_28px_rgba(0,0,0,0.12)] bg-sky-100">
                {/* Daylight sky & outdoor silhouette backdrop */}
                <div
                  className="absolute inset-0 transition-all duration-500"
                  style={{
                    background:
                      "linear-gradient(180deg, #60a5fa 0%, #bae6fd 52%, #fef9c3 82%, #bbf7d0 100%)",
                  }}
                >
                  {/* Warm sun glow */}
                  <div
                    className="absolute top-[12%] right-[16%] w-20 h-20 sm:w-28 sm:h-28 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(255,253,231,0.98) 0%, rgba(253,224,71,0.45) 45%, rgba(253,224,71,0) 75%)",
                    }}
                  />
                  {/* Soft garden hills */}
                  <div
                    className="absolute bottom-0 left-[-10%] w-[70%] h-[28%] rounded-t-[100%]"
                    style={{ background: "linear-gradient(180deg,#86efac 0%,#15803d 100%)", opacity: 0.72 }}
                  />
                  <div
                    className="absolute bottom-0 right-[-10%] w-[65%] h-[24%] rounded-t-[100%]"
                    style={{ background: "linear-gradient(180deg,#4ade80 0%,#166534 100%)", opacity: 0.78 }}
                  />
                </div>

                {/* Window glass mullions */}
                <div className="absolute inset-0 pointer-events-none z-[1]">
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 bg-white/85 shadow-sm" />
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 bg-white/85 shadow-sm" />
                </div>

                {/* Room interior shadow overlay responding to light level */}
                <div
                  className="absolute inset-0 pointer-events-none z-[2] transition-opacity duration-500"
                  style={{
                    backgroundColor: "#0f172a",
                    opacity: Math.max(0, 0.74 - lightLevel * 0.74),
                  }}
                />

                {/* A. CURTAINS DEMO */}
                {activeTab === "curtains" && (
                  <div className="absolute inset-0 z-10 overflow-hidden">
                    {/* Top brass curtain rod */}
                    <div
                      className="absolute top-2 inset-x-0 h-2.5 z-30 shadow-md"
                      style={{
                        background:
                          "linear-gradient(180deg, #fef3c7 0%, #b45309 50%, #78350f 100%)",
                      }}
                    />

                    {/* Left Curtain */}
                    <div
                      className="absolute top-3 left-0 h-[calc(100%-12px)] w-1/2 z-20 transition-transform duration-500 ease-out"
                      style={{
                        backgroundImage: curtainPleats,
                        transformOrigin: "left center",
                        transform: `scaleX(${Math.max(0.18, 1 - (curtainOpen / 100) * 0.82)})`,
                        boxShadow: "inset -18px 0 32px rgba(0,0,0,0.42), 6px 0 18px rgba(0,0,0,0.3)",
                      }}
                    >
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0.28) 100%)",
                        }}
                      />
                    </div>

                    {/* Right Curtain */}
                    <div
                      className="absolute top-3 right-0 h-[calc(100%-12px)] w-1/2 z-20 transition-transform duration-500 ease-out"
                      style={{
                        backgroundImage: curtainPleats,
                        transformOrigin: "right center",
                        transform: `scaleX(${Math.max(0.18, 1 - (curtainOpen / 100) * 0.82)})`,
                        boxShadow: "inset 18px 0 32px rgba(0,0,0,0.42), -6px 0 18px rgba(0,0,0,0.3)",
                      }}
                    >
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0.28) 100%)",
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* B. VENETIAN / ZEBRA BLINDS DEMO */}
                {activeTab === "blinds" && (
                  <div
                    className="absolute inset-0 z-10 overflow-hidden"
                    style={{ perspective: "900px" }}
                  >
                    {/* Top aluminium headrail */}
                    <div
                      className="relative z-30 h-4 w-full shadow-md"
                      style={{
                        background:
                          "linear-gradient(180deg, #f8fafc 0%, #cbd5e1 55%, #64748b 100%)",
                      }}
                    />

                    {/* Vertical lift cords */}
                    <div
                      className="absolute top-4 inset-x-0 z-10 pointer-events-none transition-all duration-300"
                      style={{ height: `calc(${blindHeight}% - 16px)` }}
                    >
                      <div className="absolute left-[18%] inset-y-0 w-[1.5px] bg-white/80 shadow-sm" />
                      <div className="absolute right-[18%] inset-y-0 w-[1.5px] bg-white/80 shadow-sm" />
                    </div>

                    {/* Slats stack */}
                    <div
                      className="relative z-20 w-full flex flex-col justify-between transition-all duration-300 ease-out"
                      style={{
                        height: `calc(${Math.max(blindHeight, 6)}% - 4px)`,
                      }}
                    >
                      {Array.from({ length: SLAT_COUNT }).map((_, i) => {
                        const tiltDeg = (slatAngle / 90) * 82;
                        return (
                          <div
                            key={i}
                            className="w-full h-[6.8%] rounded-[1px] transition-transform duration-300 ease-out"
                            style={{
                              transform: `rotateX(${tiltDeg}deg)`,
                              transformStyle: "preserve-3d",
                              background:
                                "linear-gradient(180deg, #fefce8 0%, #e7e5e4 55%, #a8a29e 100%)",
                              boxShadow: `0 ${Math.max(1, (1 - slatAngle / 90) * 3)}px 4px rgba(0,0,0,${
                                0.32 - (slatAngle / 90) * 0.2
                              })`,
                            }}
                          />
                        );
                      })}
                      {/* Bottom weighted rail */}
                      <div
                        className="w-full h-3 rounded-sm shadow-md"
                        style={{
                          background:
                            "linear-gradient(180deg, #e2e8f0 0%, #94a3b8 60%, #475569 100%)",
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* C. ROLLER BLINDS DEMO */}
                {activeTab === "roller" && (
                  <div className="absolute inset-0 z-10 overflow-hidden">
                    {/* Top cylindrical cassette roller spool */}
                    <div
                      className="relative z-30 w-full h-6 shadow-lg flex items-center"
                      style={{
                        background:
                          "linear-gradient(180deg, #e7e5e4 0%, #fafaf9 32%, #a8a29e 78%, #57534e 100%)",
                      }}
                    >
                      {/* Spinning spool pattern */}
                      <div
                        className="h-3.5 w-[94%] mx-auto rounded-full transition-all duration-300"
                        style={{
                          background:
                            "repeating-linear-gradient(90deg, #b9936c 0%, #d6b892 12%, #8b6a47 24%)",
                          transform: `scaleY(${0.7 + (1 - rollerDrop / 100) * 0.48})`,
                          boxShadow: "inset 0 2px 4px rgba(0,0,0,0.28)",
                        }}
                      />
                    </div>

                    {/* Rolling fabric sheet */}
                    <div
                      className="relative z-20 w-full transition-all duration-300 ease-out"
                      style={{
                        height: `calc(${rollerDrop}% - 12px)`,
                        minHeight: rollerDrop > 0 ? "18px" : "0px",
                        background:
                          "repeating-linear-gradient(0deg, #e6d5bf 0px, #e6d5bf 3px, #dcc7ab 3px, #dcc7ab 5px)",
                        boxShadow: "0 12px 24px rgba(0,0,0,0.34)",
                      }}
                    >
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.08) 18%, rgba(0,0,0,0.06) 100%)",
                        }}
                      />
                      {/* Bottom metallic weighted bar */}
                      <div
                        className="absolute bottom-0 inset-x-0 h-3.5"
                        style={{
                          background:
                            "linear-gradient(180deg, #f8fafc 0%, #94a3b8 55%, #334155 100%)",
                        }}
                      />
                    </div>

                    {/* Side beaded pull chain */}
                    <div className="absolute top-6 right-3 z-30 flex flex-col items-center gap-1 pointer-events-none">
                      {Array.from({ length: 14 }).map((_, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-gray-200 border border-gray-500/60 shadow-sm transition-transform duration-300"
                          style={{
                            transform: `translateY(${(rollerDrop / 100) * 14}px)`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Window sill */}
              <div
                className="h-3.5 -mx-1 mt-1 rounded-b-md shadow-md"
                style={{
                  background: "linear-gradient(180deg, #ffffff 0%, #e5e7eb 100%)",
                }}
              />
            </div>
          </div>

          {/* Controls Panel */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
              <SlidersHorizontal size={14} className="text-primary-700" />
              Live Controls
            </div>

            {activeTab === "curtains" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-semibold text-accent-charcoal">
                    <label htmlFor="curtain-open-slider">Curtain Opening</label>
                    <span className="text-primary-700">{curtainOpen}%</span>
                  </div>
                  <input
                    id="curtain-open-slider"
                    type="range"
                    min="0"
                    max="100"
                    value={curtainOpen}
                    onChange={(e) => setCurtainOpen(Number(e.target.value))}
                    className="w-full accent-primary-700 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "Close", val: 0 },
                    { label: "Half Open", val: 50 },
                    { label: "Fully Open", val: 100 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCurtainOpen(preset.val)}
                      className="px-4 py-2 rounded-full text-xs font-semibold border border-gray-200 hover:border-primary-700 hover:text-primary-700 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "blinds" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-semibold text-accent-charcoal">
                    <label htmlFor="blind-height-slider">Lower / Raise Blinds</label>
                    <span className="text-primary-700">{blindHeight}%</span>
                  </div>
                  <input
                    id="blind-height-slider"
                    type="range"
                    min="10"
                    max="100"
                    value={blindHeight}
                    onChange={(e) => setBlindHeight(Number(e.target.value))}
                    className="w-full accent-primary-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-semibold text-accent-charcoal">
                    <label htmlFor="slat-angle-slider">Slat Tilt Angle</label>
                    <span className="text-primary-700">{slatAngle}°</span>
                  </div>
                  <input
                    id="slat-angle-slider"
                    type="range"
                    min="0"
                    max="90"
                    value={slatAngle}
                    onChange={(e) => setSlatAngle(Number(e.target.value))}
                    className="w-full accent-primary-700 cursor-pointer"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBlindHeight(100);
                      setSlatAngle(0);
                    }}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold border border-gray-200 hover:border-primary-700 hover:text-primary-700 transition-colors"
                  >
                    Privacy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlindHeight(100);
                      setSlatAngle(45);
                    }}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold border border-gray-200 hover:border-primary-700 hover:text-primary-700 transition-colors"
                  >
                    Filtered Light
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlindHeight(15);
                      setSlatAngle(85);
                    }}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold border border-gray-200 hover:border-primary-700 hover:text-primary-700 transition-colors"
                  >
                    Full View
                  </button>
                </div>
              </div>
            )}

            {activeTab === "roller" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-semibold text-accent-charcoal">
                    <label htmlFor="roller-drop-slider">Roll Up / Down</label>
                    <span className="text-primary-700">{rollerDrop}%</span>
                  </div>
                  <input
                    id="roller-drop-slider"
                    type="range"
                    min="0"
                    max="100"
                    value={rollerDrop}
                    onChange={(e) => setRollerDrop(Number(e.target.value))}
                    className="w-full accent-primary-700 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "Roll Up", val: 0 },
                    { label: "Half Down", val: 50 },
                    { label: "Full Shade", val: 100 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setRollerDrop(preset.val)}
                      className="px-4 py-2 rounded-full text-xs font-semibold border border-gray-200 hover:border-primary-700 hover:text-primary-700 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Daylight Indicator */}
            <div className="bg-amber-50/80 border border-amber-100 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                <span className="inline-flex items-center gap-1.5">
                  <Sun size={15} className="text-amber-500" />
                  Natural Light Level
                </span>
                <span>{Math.round(lightLevel * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-amber-200/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${Math.round(lightLevel * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={`/products?category=${encodeURIComponent(currentTab.category)}`}
                className="btn-primary text-sm py-2.5 px-6 inline-flex items-center gap-1.5"
              >
                Explore {currentTab.category} <ArrowRight size={15} />
              </Link>
              <Link
                to="/request-quote"
                className="btn-outline text-sm py-2.5 px-5"
              >
                Free Measurement
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default InteractiveShowcase;
