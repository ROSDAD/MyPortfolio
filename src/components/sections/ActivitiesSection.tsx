"use client";
import { activities, formatPeriod } from "@/lib/content";
import { Bullets, Entry, EntryList } from "./shared";

export function ActivitiesSection({ highlight }: { highlight?: string }) {
  return (
    <EntryList>
      {activities.map((a) => (
        <Entry
          key={a.id}
          id={a.id}
          highlight={highlight}
          title={a.role}
          subtitle={a.organization}
          period={formatPeriod(a.start, a.end)}
        >
          <Bullets items={a.highlights} />
        </Entry>
      ))}
    </EntryList>
  );
}
