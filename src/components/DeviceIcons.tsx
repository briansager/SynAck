import type { NodeIconType } from '../data/protocols';

export type IsometricDeviceKind = NodeIconType | 'mobile';

interface IsometricGlyphProps {
  type: IsometricDeviceKind;
  color: string;
  active?: boolean;
}

/**
 * Renders an isometric SVG hardware illustration centered at (0, 0) in a ~32x32 coordinate space.
 * Designed to be embedded inside <g transform="translate(x, y)"> in SVG topologies.
 */
export function IsometricHardwareGlyph({
  type,
  color,
  active = false,
}: IsometricGlyphProps) {
  const fillSoft = active ? `${color}26` : 'rgba(148, 163, 184, 0.14)';
  const fillMid = active ? `${color}42` : 'rgba(148, 163, 184, 0.24)';

  switch (type) {
    case 'client':
      // Isometric Workstation / Laptop with glowing angled screen
      return (
        <g stroke={color} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          {/* Laptop Screen Lid (isometric tilt) */}
          <polygon
            points="-11,-11 6,-15 11,-2 -6,2"
            fill={fillSoft}
          />
          {/* Live Screen Inner Glow */}
          <polygon
            points="-8.5,-9 4.5,-12.2 8.2,-3.2 -4.8,0"
            fill={active ? `${color}55` : 'none'}
            strokeWidth="0.85"
            strokeOpacity="0.85"
          />
          {/* Terminal prompt line on screen */}
          <line x1="-5" y1="-6.5" x2="1.5" y2="-8" strokeWidth="1.1" />
          <line x1="-3.5" y1="-3.8" x2="3.5" y2="-5.4" strokeWidth="0.9" strokeOpacity="0.7" />
          {/* Keyboard Base Deck */}
          <polygon
            points="-6,2 11,-2 15,6 -2,10"
            fill={fillMid}
          />
          {/* Base thickness edge */}
          <path d="M-2,10 L15,6 L15,8 L-2,12 Z" fill={fillSoft} strokeWidth="1" />
          <path d="M-6,2 L-2,10 L-2,12 L-6,4 Z" fill={fillSoft} strokeWidth="1" />
          {/* Active LED dot */}
          <circle
            cx="10.5"
            cy="3.5"
            r="1.1"
            fill={active ? '#34D399' : color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
        </g>
      );

    case 'mobile':
      // Isometric Smartphone with OLED screen & signal arc
      return (
        <g stroke={color} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          {/* Phone Chassis */}
          <polygon
            points="-6,-11 5,-14 10,8 -1,11"
            fill={fillMid}
          />
          {/* Side Bezel Thickness */}
          <path d="M-1,11 L10,8 L10,10.5 L-1,13.5 Z" fill={fillSoft} strokeWidth="1" />
          {/* OLED Screen */}
          <polygon
            points="-4,-8.8 3.5,-10.8 7.5,5.6 0,7.6"
            fill={active ? `${color}48` : fillSoft}
            strokeWidth="0.9"
          />
          {/* Top signal wave */}
          <path d="M-10,-8 Q-12,-12 -8,-14" fill="none" strokeWidth="1.1" strokeOpacity={active ? 1 : 0.6} />
          <path d="M-7.5,-7 Q-9,-9.5 -6.5,-11" fill="none" strokeWidth="1.1" strokeOpacity={active ? 1 : 0.6} />
          {/* Home bar */}
          <line x1="2" y1="6.8" x2="5" y2="6" strokeWidth="1.1" />
        </g>
      );

    case 'router':
      // Isometric Dual-Antenna Hardware Router with blinking LEDs
      return (
        <g stroke={color} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          {/* Twin Antennas */}
          <line x1="-6" y1="-2" x2="-8" y2="-13" strokeWidth="1.5" />
          <circle cx="-8" cy="-13.5" r="1.1" fill={color} stroke="none" />
          <line x1="5" y1="-5" x2="7" y2="-15" strokeWidth="1.5" />
          <circle cx="7" cy="-15.5" r="1.1" fill={color} stroke="none" />
          {/* Top Face */}
          <polygon points="-13,1 0,-5 13,1 0,7" fill={fillSoft} />
          {/* Front-Left Face */}
          <polygon points="-13,1 0,7 0,12 -13,6" fill={fillMid} />
          {/* Front-Right Face */}
          <polygon points="0,7 13,1 13,6 0,12" fill={fillSoft} />
          {/* Blinking Status LEDs on Front-Right */}
          <circle
            cx="3.5"
            cy="7.8"
            r="1.15"
            fill={active ? '#34D399' : color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
          <circle
            cx="7"
            cy="6.2"
            r="1.15"
            fill={active ? '#38BDF8' : color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
          <circle cx="10.2" cy="4.7" r="1" fill={color} stroke="none" opacity="0.6" />
        </g>
      );

    case 'dns':
      // Isometric Stacked Directory / Lookup Tower
      return (
        <g stroke={color} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Bottom Tier */}
          <polygon points="-11,6 0,1 11,6 0,11" fill={fillSoft} />
          <path d="M-11,6 L-11,9.5 L0,14.5 L11,9.5 L11,6" fill={fillMid} />
          {/* Middle Tier */}
          <polygon points="-11,0 0,-5 11,0 0,5" fill={fillSoft} />
          <path d="M-11,0 L-11,3.5 L0,8.5 L11,3.5 L11,0" fill={fillMid} />
          {/* Top Tier */}
          <polygon points="-11,-6 0,-11 11,-6 0,-1" fill={active ? `${color}40` : fillSoft} />
          <path d="M-11,-6 L-11,-2.5 L0,2.5 L11,-2.5 L11,-6" fill={fillMid} />
          {/* Subtle Lookup Pulse Dot on Top */}
          <circle
            cx="0"
            cy="-6"
            r="1.8"
            fill={color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
        </g>
      );

    case 'server':
      // Isometric Multi-Blade Server Rack with drive bays & pulsing LEDs
      return (
        <g stroke={color} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Rack Top */}
          <polygon points="-10,-9 0,-14 10,-9 0,-4" fill={fillSoft} />
          {/* Left Chassis Wall */}
          <polygon points="-10,-9 0,-4 0,13 -10,8" fill={fillMid} />
          {/* Right Front Face (Drive Bays) */}
          <polygon points="0,-4 10,-9 10,8 0,13" fill={fillSoft} />
          {/* Horizontal Blade Dividers */}
          <line x1="0" y1="1.5" x2="10" y2="-3.5" strokeWidth="1" />
          <line x1="0" y1="7" x2="10" y2="2" strokeWidth="1" />
          {/* Drive Bay Activity LEDs */}
          <circle
            cx="3"
            cy="-2.2"
            r="1.05"
            fill={active ? '#34D399' : color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
          <circle
            cx="3"
            cy="3.3"
            r="1.05"
            fill={active ? color : '#94A3B8'}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
          <circle
            cx="3"
            cy="8.8"
            r="1.05"
            fill={active ? '#38BDF8' : color}
            stroke="none"
          />
          {/* Vent lines on right */}
          <line x1="5.5" y1="-3.5" x2="8.2" y2="-4.8" strokeWidth="0.9" opacity="0.7" />
          <line x1="5.5" y1="2" x2="8.2" y2="0.7" strokeWidth="0.9" opacity="0.7" />
          <line x1="5.5" y1="7.5" x2="8.2" y2="6.2" strokeWidth="0.9" opacity="0.7" />
        </g>
      );

    case 'internet':
      // Isometric Cloud / Backbone Mesh Node with routing arcs
      return (
        <g stroke={color} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer Isometric Diamond Mesh */}
          <polygon points="0,-12 12,-2 0,8 -12,-2" fill={fillSoft} />
          {/* Inner Routing Core */}
          <polygon points="0,-6 6,-1 0,4 -6,-1" fill={active ? `${color}45` : fillMid} />
          {/* Routing Arcs */}
          <path d="M-12,-2 Q0,-10 12,-2" fill="none" strokeDasharray="2 2" strokeWidth="1" />
          <path d="M-10,5 Q0,13 10,5" fill="none" strokeWidth="1.1" opacity="0.8" />
          {/* Corner Mesh Nodes */}
          <circle cx="0" cy="-12" r="1.5" fill={color} stroke="none" />
          <circle cx="12" cy="-2" r="1.5" fill={color} stroke="none" />
          <circle cx="-12" cy="-2" r="1.5" fill={color} stroke="none" />
          <circle
            cx="0"
            cy="-1"
            r="1.7"
            fill={active ? '#34D399' : color}
            stroke="none"
            className={active ? 'animate-led-pulse' : undefined}
          />
        </g>
      );
  }
}

/**
 * Standalone SVG wrapper for using isometric hardware icons outside the topology SVG
 * (e.g., Sequence Diagram lifeline headers).
 */
export function DeviceIconBadge({
  type,
  color,
  active = false,
  className = 'w-6 h-6',
}: IsometricGlyphProps & { className?: string }) {
  return (
    <svg viewBox="-16 -16 32 32" className={className} aria-hidden="true">
      <IsometricHardwareGlyph type={type} color={color} active={active} />
    </svg>
  );
}
