import { Box } from "@mui/material";
import { Desktop } from "@/components/desktop/Desktop";
import { MobileLayout } from "@/components/mobile/MobileLayout";
import { VisitTracker } from "@/components/VisitTracker";

/**
 * Both layouts are pre-rendered; CSS picks one (globals.css: below 900px wide, or a
 * touch screen in portrait, gets the phone layout), so there is no layout flash and
 * search engines always get the full content as plain HTML.
 */
export default function Home() {
  return (
    <>
      <VisitTracker />
      <Box className="layout-desktop">
        <Desktop />
      </Box>
      <Box className="layout-phone">
        <MobileLayout />
      </Box>
    </>
  );
}
