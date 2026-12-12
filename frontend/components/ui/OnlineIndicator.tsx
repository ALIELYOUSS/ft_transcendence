type OnlineIndicatorProps = {
  username: string;
  isOnline: boolean;
  size?: "small" | "large";
};

export function OnlineIndicator({
  username,
  isOnline,
  size = "small",
}: OnlineIndicatorProps) {
  return (
    <span
      role="img"
      aria-label={`${username} is ${isOnline ? "online" : "offline"}`}
      className={`pointer-events-none absolute bottom-0 right-0 rounded-full border-2 border-white ${
        size === "large" ? "size-4" : "size-3"
      } ${isOnline ? "bg-green-500" : "bg-gray-400"}`}
    />
  );
}
