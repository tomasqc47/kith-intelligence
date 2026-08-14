interface MeridianLogoProps {
  size?: number;
  className?: string;
}

export default function MeridianLogo({ size = 28, className = "" }: MeridianLogoProps) {
  return (
    <img
      src="/meridian-logo2.png"
      alt="Meridian"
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