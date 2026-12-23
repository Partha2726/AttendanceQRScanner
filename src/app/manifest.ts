import type { MetadataRoute } from "next";

/** Lets students add the site to their Home Screen, which iPhones require before allowing alerts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nexus Attendance", short_name: "Nexus Pass", start_url: "/", display: "standalone",
    background_color: "#05080d", theme_color: "#05080d",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
