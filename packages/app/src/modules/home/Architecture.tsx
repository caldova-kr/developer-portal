import { Diagram, elbow, useDiagramColors } from './Diagram';

const H = 64;

/**
 * How the portal runs, from infra/portal.bicep. This page's code can be downloaded without signing in, so no resource
 * names, addresses or details of how the origin is guarded.
 */
export const Architecture = () => {
  const color = useDiagramColors();
  const id = 'portal-architecture';

  const node = (
    x: number,
    y: number,
    w: number,
    name: string,
    sub: string,
    focal = false,
  ) => (
    <g key={name}>
      <rect
        x={x}
        y={y}
        width={w}
        height={H}
        rx={8}
        fill={color.paper}
        stroke={focal ? color.accent : color.rule}
        strokeWidth={focal ? 2 : 1}
      />
      <text
        x={x + w / 2}
        y={y + 28}
        textAnchor="middle"
        fontSize={14}
        fontWeight={700}
        fill={color.ink}
      >
        {name}
      </text>
      <text
        x={x + w / 2}
        y={y + 47}
        textAnchor="middle"
        fontSize={12}
        fill={color.muted}
      >
        {sub}
      </text>
    </g>
  );
  const line = (d: string, dashed = false) => (
    <path
      d={d}
      fill="none"
      stroke={color.muted}
      strokeWidth={1.25}
      strokeDasharray={dashed ? '5 4' : undefined}
      markerEnd={`url(#${id}-muted)`}
    />
  );
  const label = (
    x: number,
    y: number,
    text: string,
    anchor: 'middle' | 'start' = 'middle',
  ) => (
    <text x={x} y={y} textAnchor={anchor} fontSize={12} fill={color.muted}>
      {text}
    </text>
  );

  return (
    <Diagram
      id={id}
      title="개발자 포털 아키텍처"
      description="브라우저 요청은 Azure Front Door의 WAF를 거쳐 Container Apps의 Backstage로 전달됩니다. Backstage는 가상 네트워크 안의 PostgreSQL에 저장하고, GitHub App으로 로그인과 리포지토리 작업을 처리합니다."
      width={960}
      height={368}
    >
      <rect
        x={440}
        y={40}
        width={504}
        height={168}
        rx={10}
        fill="none"
        stroke={color.rule}
        strokeDasharray="4 4"
      />
      {label(456, 64, 'Azure 가상 네트워크', 'start')}

      {line('M 164 128 H 232')}
      {label(198, 116, 'HTTPS')}
      {line('M 392 128 H 472')}
      {line('M 664 128 H 744')}
      {label(704, 116, 'SQL')}
      {line(
        'M 392 312 H 416 Q 424 312 424 304 V 248 Q 424 240 432 240 H 504 Q 512 240 512 232 V 160',
      )}
      {line('M 568 160 V 280')}
      {line(elbow([624, 160], [824, 280], 240, 'v'), true)}
      {label(724, 230, '로그')}

      {node(16, 96, 148, '브라우저', '조직 구성원')}
      {node(232, 96, 160, 'Azure Front Door', 'WAF · 인증서')}
      {node(472, 96, 192, 'Backstage', 'Azure Container Apps', true)}
      {node(744, 96, 160, 'PostgreSQL', '카탈로그 · 실행 기록')}
      {node(232, 280, 160, 'Container Registry', '컨테이너 이미지')}
      {node(472, 280, 192, 'GitHub', '로그인 · 조회 · 리포지토리 생성')}
      {node(744, 280, 160, 'Log Analytics', '접근 · 실행 로그')}
    </Diagram>
  );
};
