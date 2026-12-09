import Image from "next/image";

const prizes: Record<string, { src: string; width: number; height: number }> = {
  tga: { src: "/awards/tga-trophy.png", width: 1442, height: 1742 },
  dice: { src: "/awards/dice-prize.png", width: 96, height: 120 },
  gdca: { src: "/awards/gdca-prize.png", width: 96, height: 120 },
  bafta: { src: "/awards/bafta-prize.png", width: 96, height: 120 },
  pcgamer: { src: "/awards/pcgamer-prize.png", width: 96, height: 120 },
  steam: { src: "/awards/steam-prize.png", width: 96, height: 120 },
  joystick: { src: "/awards/joystick-prize.png", width: 96, height: 120 },
};

const generic = { src: "/awards/generic-prize.png", width: 96, height: 120 };

export default function TrophyIcon({ className = "h-5 w-5", status = "nominee", organization }: {
  className?: string;
  status?: "winner" | "nominee";
  organization?: string;
}) {
  const source = organization ? (prizes[organization] ?? generic) : generic;
  const filter = status === "nominee" ? "grayscale(1) brightness(1.15)"
    : organization === "tga" ? "grayscale(1) sepia(1) saturate(2.2) brightness(1.3)" : undefined;
  return <Image {...source} alt="" aria-hidden="true" sizes="80px"
    className={`shrink-0 object-contain ${className}`} style={{ filter }} />;
}
