import { Box } from "@mui/material";
import { Desktop } from "@/components/desktop/Desktop";
import { MobileLayout } from "@/components/mobile/MobileLayout";

/**
 * Both layouts are pre-rendered; CSS picks one (globals.css: below 900px wide, or a
 * touch screen in portrait, gets the phone layout), so there is no layout flash and
 * search engines always get the full content as plain HTML.
 */
export default function Home() {
  return (
    <>
      <Box className="layout-desktop">
        <Desktop />
      </Box>
      <Box className="layout-phone">
        <MobileLayout />
      </Box>
    </>
  );
}
