import Svg, { Path, Rect } from "react-native-svg";

export function MenuIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d="M5 7h14" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M5 12h14" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M5 17h14" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function TasksIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M7 7h14M7 12h14M7 17h14"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path
        d="M3.5 7h.01M3.5 12h.01M3.5 17h.01"
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function BoardsIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Rect x={4} y={5} width={6} height={14} rx={2} fill="none" stroke={color} strokeWidth={2} />
      <Rect x={14} y={5} width={6} height={8} rx={2} fill="none" stroke={color} strokeWidth={2} />
      <Rect x={14} y={15} width={6} height={4} rx={2} fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function ProjectsIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M4.5 7.5h6l1.5 2h7.5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PeopleIcon({ color = "#6D6558" }: { color?: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24">
      <Path
        d="M8.2 12.2a3.3 3.3 0 1 0-3.3-3.3 3.3 3.3 0 0 0 3.3 3.3Zm7.6 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M2.8 19.2c.7-3 3.2-4.8 7.3-4.8s6.6 1.8 7.3 4.8"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M14.2 14.9c2.9.1 4.8 1.3 5.5 4.3"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
