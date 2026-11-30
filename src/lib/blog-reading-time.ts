import type { BlogPost } from "@/types";

export function getReadingTimeMinutes(post: BlogPost): number | undefined {
  const minutes = post.reading_time === undefined ? post.read_time_minutes : post.reading_time;
  return typeof minutes === "number" && Number.isInteger(minutes) && minutes > 0 ? minutes : undefined;
}
