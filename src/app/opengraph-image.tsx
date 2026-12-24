import { ImageResponse } from "next/og";

export const alt =
  "Renato Monteiro (renato0x) — Engenharia criativa e projetos open source";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const asciiTopRow = ".:=+*#@  .:=+*#@  .:=+*#@  .:=+*#@  .:=+*#@  .:=+*#@  .:=+*#@";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0d10",
          color: "#e7edf3",
          padding: "56px 64px",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 28,
            right: 28,
            bottom: 28,
            left: 28,
            border: "1px solid #262d36",
            borderRadius: "12px",
            display: "flex",
          }}
        />

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "monospace",
            fontSize: 20,
            color: "#525e6e",
            letterSpacing: "0.08em",
            position: "relative",
          }}
        >
          <span>{asciiTopRow}</span>
          <span style={{ color: "#93a0b0" }}>@renato0x</span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "20px",
            }}
          >
            <span
              style={{
                fontSize: 72,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                color: "#e7edf3",
                lineHeight: 1.05,
              }}
            >
              Renato Monteiro
            </span>
          </div>

          <span
            style={{
              fontSize: 30,
              color: "#a5b1bf",
              letterSpacing: "-0.01em",
              lineHeight: 1.35,
            }}
          >
            Desenvolvedor de software (web, desktop e automação)
          </span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "18px",
              marginTop: "18px",
              fontFamily: "monospace",
              fontSize: 24,
              color: "#c7d0da",
            }}
          >
            <span>SUB-SEEMG</span>
            <span style={{ color: "#4d5764" }}>/</span>
            <span>CashPad</span>
            <span style={{ color: "#4d5764" }}>/</span>
            <span>Transcrypty</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "monospace",
            fontSize: 20,
            color: "#8895a5",
            position: "relative",
            borderTop: "1px solid #1e242c",
            paddingTop: "22px",
          }}
        >
          <span>renatoox.is-a.dev</span>
          <span style={{ color: "#525e6e", letterSpacing: "0.08em" }}>
            .:=+*#@  Motion  /  ASCII
          </span>
        </div>
      </div>
    ),
    size,
  );
}
