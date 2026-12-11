import { Avatar } from "@mui/material";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .slice(0, 2)
    .join("");

/** profile.photo when set in content/profile.json, otherwise initials. */
export function ProfileAvatar({ size }: { size: number }) {
  return (
    <Avatar
      src={profile.photo ? asset(profile.photo) : undefined}
      alt={profile.photo ? profile.name : undefined}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        fontWeight: 600,
        bgcolor: "rgba(255,255,255,0.18)",
        color: "#fff",
        border: "2px solid rgba(255,255,255,0.7)",
        backdropFilter: "blur(6px)",
      }}
    >
      {initials(profile.name)}
    </Avatar>
  );
}
