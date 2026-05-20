import Svg, { Path, Rect, Circle } from "react-native-svg";

export function InboxBackIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d="M14.5 6.5 9 12l5.5 5.5" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function FilterIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M4 6h16l-6.2 7.1v4.5l-3.6 1.8v-6.3L4 6Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SortIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d="M7 4v16" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M4.5 7 7 4.5 9.5 7" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17 20V4" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M14.5 17 17 19.5 19.5 17" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function MoreIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Circle cx="6.2" cy="12" r="1.6" fill={color} />
      <Circle cx="12" cy="12" r="1.6" fill={color} />
      <Circle cx="17.8" cy="12" r="1.6" fill={color} />
    </Svg>
  );
}

export function CalendarIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Rect x="4.5" y="6.5" width="15" height="13" rx="3" fill="none" stroke={color} strokeWidth={2} />
      <Path d="M7.5 4.8v3.4M16.5 4.8v3.4" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M4.5 10h15" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function PlusIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d="M12 5v14M5 12h14" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function CheckboxEmptyIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function CheckboxCheckedIcon({ color = "#1057FF" }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="none" stroke={color} strokeWidth={2} />
      <Path
        d="M8.2 12.4l2.4 2.4 5.2-5.2"
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export type WorkflowStatus = "not_started" | "in_progress" | "postponed" | "cancelled" | "note";

export function WorkflowGlyph({
  status,
  color = "#6D6558",
}: {
  status: WorkflowStatus;
  color?: string;
}) {
  if (status === "in_progress") {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M9 7l10 5-10 5V7Z" fill={color} />
      </Svg>
    );
  }
  if (status === "postponed") {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M7 6h3v12H7V6Zm7 0h3v12h-3V6Z" fill={color} />
      </Svg>
    );
  }
  if (status === "cancelled") {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M5 19 19 5" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M7 5h12v12" fill="none" stroke={color} strokeWidth={1.8} opacity={0.25} />
      </Svg>
    );
  }
  if (status === "note") {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M7 5h10v10l-4 4H7V5Z" fill="none" stroke={color} strokeWidth={2} />
        <Path d="M13 19v-4h4" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    );
  }
  // not_started
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="4.8" fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}
