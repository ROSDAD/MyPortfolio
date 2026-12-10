import { Box } from "@mui/material";
import { Desktop } from "@/components/desktop/Desktop";
import { MobileLayout } from "@/components/mobile/MobileLayout";

/**
 * Both layouts are pre-rendered; CSS picks one by screen width, so there is no
 * layout flash and search engines always get the full content as plain HTML.
 */
export default function Home() {
  return (
    <>
      <Box sx={{ display: { xs: "none", md: "block" } }}>
        <Desktop />
      </Box>
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <MobileLayout />
      </Box>
    </>
  );
}
