import type { ReportPreviewData } from "@/lib/report-preview";

// ImageResponse supports flexbox and inline styles, rather than Tailwind's CSS.
export function ReportPreviewImage({ data }: { data: ReportPreviewData }) {
  const figureSize =
    data.monthly.length > 18 ? 58 : data.monthly.length > 12 ? 78 : 110;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        padding: "46px 56px 32px",
        background: "#f1ede5",
        color: "#241b14",
        fontFamily: "sans-serif",
      }}
    >
      <svg
        width="1200"
        height="630"
        viewBox="0 0 1200 630"
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <path
          d="M120 0V630M280 0V630M440 0V630M600 0V630M760 0V630M920 0V630M1080 0V630M0 150H1200M0 310H1200M0 470H1200"
          stroke="#ded6cb"
          strokeWidth="1"
        />
      </svg>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 50,
              height: 50,
              borderRadius: 14,
              background: "#ffbf59",
            }}
          >
            <svg width="34" height="34" viewBox="0 0 32 32" fill="#241b14">
              <path d="M5 6h23l-6 6H5V6Zm7 8h7v12h-7V14Z" />
            </svg>
          </div>
          <span style={{ fontSize: 46, fontWeight: 800, letterSpacing: -2 }}>
            trim
          </span>
          <span style={{ fontSize: 18, color: "#5c5148", marginLeft: 6 }}>
            by Meterline
          </span>
        </div>
        <div
          style={{
            display: "flex",
            background: "#fff",
            padding: "12px 20px",
            borderRadius: 999,
            fontSize: 18,
          }}
        >
          Saved cost comparison
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
        <div
          style={{
            display: "flex",
            fontSize: 17,
            letterSpacing: 3,
            color: "#5c5148",
          }}
        >
          POTENTIAL MONTHLY SAVINGS
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            marginTop: 6,
            gap: 18,
          }}
        >
          <span
            style={{
              fontSize: figureSize,
              fontWeight: 800,
              letterSpacing: -4,
              lineHeight: 1.1,
            }}
          >
            {data.monthly}
          </span>
          <span style={{ fontSize: 30, color: "#5c5148" }}>/ month</span>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 16,
            fontSize: 23,
            color: "#6b3b07",
          }}
        >
          {data.hasSavings
            ? `${data.annual} a year under these assumptions.`
            : "No additional savings found under these assumptions."}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          marginTop: "auto",
          background: "#fff",
          border: "1px solid #ded6cb",
          borderRadius: 24,
          padding: "22px 28px",
          gap: 32,
        }}
      >
        {[
          { label: "CURRENT / MONTH", value: data.current },
          { label: "OPTIMIZED / MONTH", value: data.optimized },
        ].map((metric, index) => (
          <div
            key={metric.label}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              borderLeft: index ? "1px solid #ded6cb" : "0px solid transparent",
              paddingLeft: index ? 32 : 0,
            }}
          >
            <span style={{ fontSize: 15, letterSpacing: 2, color: "#5c5148" }}>
              {metric.label}
            </span>
            <span
              style={{
                fontSize: metric.value.length > 16 ? 30 : 40,
                marginTop: 8,
                fontWeight: 700,
                letterSpacing: -1,
              }}
            >
              {metric.value}
            </span>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 20,
          fontSize: 15,
          color: "#5c5148",
        }}
      >
        <span>{`Saved ${data.savedDate} | ${data.workloads} ${data.workloads === 1 ? "workload" : "workloads"} | USD`}</span>
        <span>Estimates based on saved prices and assumptions.</span>
      </div>
    </div>
  );
}
