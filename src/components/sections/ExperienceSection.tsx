"use client";
import { experience, formatPeriod } from "@/lib/content";
import { Bullets, Entry, EntryList } from "./shared";

export function ExperienceSection({ highlight }: { highlight?: string }) {
  return (
    <EntryList>
      {experience.map((e) => (
        <Entry
          key={e.id}
          id={e.id}
          highlight={highlight}
          title={e.company}
          titleMeta={e.location}
          subtitle={e.title}
          period={formatPeriod(e.start, e.end)}
        >
          <Bullets items={e.highlights} />
        </Entry>
      ))}
    </EntryList>
  );
}
