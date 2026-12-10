"use client";
import { Typography } from "@mui/material";
import { education, formatPeriod } from "@/lib/content";
import { Entry, EntryList } from "./shared";

export function EducationSection({ highlight }: { highlight?: string }) {
  return (
    <EntryList>
      {education.map((e) => (
        <Entry
          key={e.id}
          id={e.id}
          highlight={highlight}
          title={`${e.institution}, ${e.location}`}
          titleMeta={`GPA: ${e.gpa.value}/${e.gpa.scale}`}
          subtitle={e.degree}
          period={formatPeriod(e.start, e.end)}
        >
          <Typography variant="body2" sx={{ fontStyle: "italic", lineHeight: 1.6 }}>
            <b>Coursework:</b> {e.coursework.join(", ")}
          </Typography>
        </Entry>
      ))}
    </EntryList>
  );
}
