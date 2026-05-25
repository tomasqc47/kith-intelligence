interface KithLogoProps {
  size?: number;
  className?: string;
}

export default function KithLogo({ size = 28, className = "" }: KithLogoProps) {
  return (
    <img
      src="/kith-logo2.png"
      alt="Kith"
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        display: "block",
        background: "transparent",
      }}
    />
  );
}