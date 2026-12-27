import React, { useEffect, useRef, useState } from "react";
import "./latest-job-rows.css";

// Keep each listing in the document just once. Native horizontal scrolling
// also lets people swipe, tab to a job, or browse with motion disabled.
function MovingRows({ jobs, renderJob }) {
  const viewport = useRef(null);
  const rowCount = Math.min(5, Math.max(2, Math.floor(jobs.length / 6)));
  const lanes = Array.from({ length: rowCount }, () => []);
  jobs.forEach((job, index) => lanes[index % rowCount].push(job));
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [interacting, hold] = useState(false);
  const direction = useRef(1);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => pause(preference.matches);
    preference.addEventListener("change", change);
    return () => preference.removeEventListener("change", change);
  }, []);

  useEffect(() => {
    if (paused || interacting) return;
    const rows = Array.from(viewport.current.children);
    let frame, last;
    // Alternate directions while keeping each row's newest job visible.
    const limits = rows.map((row) => row.scrollWidth - row.clientWidth);
    const position = rows.map((row) => Math.abs(row.scrollLeft));
    function tick(time) {
      const distance = Math.min(60, time - (last ?? time)) * 0.024;
      last = time;
      if (
        position.every((x, i) =>
          direction.current > 0 ? x >= limits[i] : x <= 0,
        )
      )
        direction.current *= -1;
      rows.forEach((row, i) => {
        position[i] = Math.max(
          0,
          Math.min(limits[i], position[i] + direction.current * distance),
        );
        row.scrollLeft = row.dir === "rtl" ? -position[i] : position[i];
      });
      frame = requestAnimationFrame(tick);
    }
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = null;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visibility.observe(viewport.current);
    const resize = new ResizeObserver(() => {
      rows.forEach((row, i) => {
        limits[i] = row.scrollWidth - row.clientWidth;
        position[i] = Math.abs(row.scrollLeft);
      });
    });
    resize.observe(viewport.current);
    return () => {
      visibility.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [paused, interacting, jobs]);

  return (
    <div className="job-showcase">
      <div
        ref={viewport}
        className="job-rows"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") hold(true);
        }}
        onPointerLeave={(e) =>
          hold(e.currentTarget.contains(document.activeElement))
        }
        onFocus={() => hold(true)}
        onBlur={(e) =>
          hold(
            e.currentTarget.matches(":hover") ||
              e.currentTarget.contains(e.relatedTarget),
          )
        }
        onTouchStart={() => pause(true)}
        onWheel={(e) => {
          if (e.deltaX) pause(true);
        }}
      >
        {lanes.map((lane, n) => (
          <div
            key={n}
            className="job-lane"
            dir={n % 2 ? "ltr" : "rtl"}
            tabIndex={0}
            role="group"
            aria-label={"Latest jobs, row " + (n + 1)}
          >
            {lane.map((job) => renderJob(job, true))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LatestJobRows({ jobs, renderJob }) {
  if (jobs.length <= 10)
    return (
      <div className={"jobgrid" + (jobs.length > 6 ? " compact-jobs" : "")}>
        {jobs.map((job) => renderJob(job, jobs.length > 6))}
      </div>
    );
  return <MovingRows jobs={jobs} renderJob={renderJob} />;
}
