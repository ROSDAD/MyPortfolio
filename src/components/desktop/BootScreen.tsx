import { Box, Typography } from "@mui/material";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { initials } from "./ProfileAvatar";

/**
 * First-visit boot moment. Always in the server HTML but hidden by CSS unless
 * <html data-first-visit> is set (globals.css), so it covers the desktop from the
 * very first paint. Desktop moves on to the lock screen after ~1.2 s or on any
 * click or key press.
 */
export function BootScreen() {
  return (
    <Box
      className="boot-screen"
      aria-hidden="true"
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1250,
        bgcolor: "#000",
        color: "#fff",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        cursor: "pointer",
      }}
    >
      <Box
        sx={{
          width: 88,
          height: 88,
          borderRadius: "50%",
          border: "2px solid rgba(255,255,255,0.85)",
          display: "grid",
          placeItems: "center",
          fontSize: 34,
          fontWeight: 600,
          letterSpacing: 1,
        }}
      >
        {initials(profile.name)}
      </Box>
      <Box className="boot-dots" sx={{ display: "flex", gap: 1 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Box key={i} component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "#fff", animationDelay: `${i * 120}ms` }} />
        ))}
      </Box>
      <Typography sx={{ position: "absolute", bottom: 32, fontSize: 13, opacity: 0.6 }}>Click or press any key to skip</Typography>
    </Box>
  );
}

/**
 * Stand-in for the lock screen while its code loads: same background, shown by CSS
 * only while <html data-locked> is set, so the desktop never flashes on page load.
 */
export function LockCover() {
  return (
    <Box
      className="lock-cover"
      aria-hidden="true"
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1240,
        backgroundImage: `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.45)), url("${asset("/images/lockscreen.webp")}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    />
  );
}
