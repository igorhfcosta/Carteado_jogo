type GearIconProps = {
  size?: number;
};

// Eight identical teeth around the same centre as the hub.
const outline=Array.from({length:32},(_,index)=>{
  const angle=(index*360/32-90)*Math.PI/180;
  const radius=index%4===1||index%4===2?9.6:7.7;
  return `${index===0?'M':'L'}${(12+Math.cos(angle)*radius).toFixed(3)} ${(12+Math.sin(angle)*radius).toFixed(3)}`;
}).join(' ')+'Z';
export function GearIcon({ size = 26 }: GearIconProps) {
  return (
    <svg
      aria-hidden="true"
      style={{display:"block",flexShrink:0}}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d={outline} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.7"/>
    </svg>
  );
}
