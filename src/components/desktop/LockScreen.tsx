"use client";
import { Box, ButtonBase, Dialog, Typography } from "@mui/material";
import { useId } from "react";
import { asset } from "@/lib/asset";
import { formatLongDate, formatTime24, useNow } from "./useNow";

/** Shown on every desktop visit and from Start → Power. Phase 3 turns this into the boot + role-picker screen. */
export function LockScreen({ open, onUnlock }: { open: boolean; onUnlock: () => void }) {
  const now = useNow();
  const titleId = useId();
  return (
    <Dialog fullScreen open={open} onClose={onUnlock} aria-labelledby={titleId}>
      <h2 id={titleId} className="visually-hidden">
        Lock screen
      </h2>
      <ButtonBase
        onClick={onUnlock}
        aria-label="Unlock"
        sx={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          py: "10vh",
          color: "#fff",
          backgroundImage: `linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.25)), url("${asset("/images/lockscreen.webp")}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          fontFamily: '"Segoe UI", sans-serif',
        }}
      >
        <Box sx={{ textAlign: "center", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
          <Typography sx={{ fontSize: { xs: 72, md: 110 }, fontWeight: 600, lineHeight: 1 }}>
            {now ? formatTime24(now) : " "}
          </Typography>
          <Typography sx={{ fontSize: { xs: 20, md: 26 }, fontWeight: 500 }}>{now ? formatLongDate(now) : " "}</Typography>
        </Box>
        <Box sx={{ textAlign: "center" }}>
          <img src={asset("/icons/system/signin.webp")} alt="" width={40} height={40} />
          <Typography sx={{ fontSize: 22, fontWeight: 500 }}>Click anywhere to unlock</Typography>
        </Box>
      </ButtonBase>
    </Dialog>
  );
}
