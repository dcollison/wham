import React, { useMemo } from 'react';
import { Grade, GRADES } from '../../types';
import { TimelineData } from './selectors';

export type TimelineChartMode = 'grade' | 'cumulative' | 'volume';

interface ProgressTimelineChartProps {
  timelineData: TimelineData;
  timelineMode: TimelineChartMode;
  viewMode: 'my' | 'group';
  activeColor: string;
}

const CHART_HEIGHT = 190;
const PLOT_LEFT = 45;
const PLOT_TOP = 20;
const PLOT_BOTTOM = 155;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

interface PlotPoint {
  x: number;
  y: number;
  label?: string;
}

interface LineSeries {
  id: string;
  color: string;
  path: string;
  points: PlotPoint[];
}

interface GridlineItem {
  key: string | number;
  y: number;
  label: string | number;
}

const ChartGridlines: React.FC<{ lines: readonly GridlineItem[]; plotRight: number }> = ({
  lines,
  plotRight
}) => (
  <>
    {lines.map((line) => (
      <g key={line.key}>
        <line
          x1={PLOT_LEFT}
          y1={line.y}
          x2={plotRight}
          y2={line.y}
          stroke="#334155"
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.4"
        />
        <text
          x={PLOT_LEFT - 8}
          y={line.y + 3.5}
          fill="#94A3B8"
          fontSize="10"
          fontFamily="monospace"
          fontWeight="bold"
          textAnchor="end"
        >
          {line.label}
        </text>
      </g>
    ))}
  </>
);

const ChartLineSeries: React.FC<{
  series: LineSeries;
  strokeWidth: number;
  radius: number;
  dotStrokeWidth: number;
  showPointLabels?: boolean;
  labelOffsetY?: number;
}> = ({ series, strokeWidth, radius, dotStrokeWidth, showPointLabels = false, labelOffsetY = 9 }) => (
  <g>
    <path
      d={series.path}
      fill="none"
      stroke={series.color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {series.points.map((pt, i) => (
      <g key={i}>
        <circle
          cx={pt.x}
          cy={pt.y}
          r={radius}
          fill={series.color}
          stroke="#11141D"
          strokeWidth={dotStrokeWidth}
        />
        {showPointLabels && pt.label !== undefined && (
          <text
            x={pt.x}
            y={pt.y - labelOffsetY}
            fill="#FFFFFF"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="middle"
          >
            {pt.label}
          </text>
        )}
      </g>
    ))}
  </g>
);

const buildSvgPath = (points: readonly PlotPoint[]): string =>
  points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');

export const ProgressTimelineChart: React.FC<ProgressTimelineChartProps> = React.memo(
  ({ timelineData, timelineMode, viewMode, activeColor }) => {
    const geometry = useMemo(() => {
      const {
        sessions,
        climberSeries,
        minGradeIdx,
        maxGradeIdx,
        maxVolume,
        maxCumulative,
        groupMaxCumulative
      } = timelineData;
      const numPoints = sessions.length;
      const chartWidth = Math.max(500, numPoints * 65);
      const plotRight = chartWidth - 25;
      const plotWidth = plotRight - PLOT_LEFT;

      const getX = (idx: number) =>
        numPoints <= 1 ? PLOT_LEFT + plotWidth / 2 : PLOT_LEFT + (idx / (numPoints - 1)) * plotWidth;

      const xLabels = sessions.map((s, idx) => ({
        key: s.date,
        x: getX(idx),
        label: s.shortDateLabel
      }));

      // Grade mode geometry
      const gradeRange = Math.max(maxGradeIdx - minGradeIdx, 1);
      const gradeGridlines: GridlineItem[] = [];
      for (let g = minGradeIdx; g <= maxGradeIdx; g++) {
        if (gradeRange <= 6 || g % 2 === 0 || g === maxGradeIdx || g === minGradeIdx) {
          gradeGridlines.push({
            key: g,
            y: PLOT_BOTTOM - ((g - minGradeIdx) / gradeRange) * PLOT_HEIGHT,
            label: GRADES[g] as Grade
          });
        }
      }

      const groupGradeSeries: LineSeries[] =
        viewMode === 'group'
          ? climberSeries
              .map((series) => {
                const points: PlotPoint[] = [];
                for (let idx = 0; idx < series.points.length; idx++) {
                  const p = series.points[idx];
                  if (p.sessionMaxIdx >= 0) {
                    points.push({
                      x: getX(idx),
                      y: PLOT_BOTTOM - ((p.sessionMaxIdx - minGradeIdx) / gradeRange) * PLOT_HEIGHT,
                      label: p.sessionMaxGrade ?? undefined
                    });
                  }
                }
                return { id: series.climber.id, color: series.color, points, path: buildSvgPath(points) };
              })
              .filter((s) => s.points.length > 0)
          : [];

      const singleGradePoints: PlotPoint[] =
        viewMode === 'my'
          ? sessions.reduce<PlotPoint[]>((acc, s, idx) => {
              if (s.sessionMaxIdx >= 0) {
                acc.push({
                  x: getX(idx),
                  y: PLOT_BOTTOM - ((s.sessionMaxIdx - minGradeIdx) / gradeRange) * PLOT_HEIGHT,
                  label: s.sessionMaxGrade ?? undefined
                });
              }
              return acc;
            }, [])
          : [];

      const singleGradeSeries: LineSeries = {
        id: 'single-grade',
        color: activeColor,
        points: singleGradePoints,
        path: buildSvgPath(singleGradePoints)
      };

      // Cumulative mode geometry
      const maxC = viewMode === 'group' ? groupMaxCumulative : maxCumulative;
      const cumulativeGridlines: GridlineItem[] = [0, Math.round(maxC / 2), maxC].map((val, i) => ({
        key: i,
        label: val,
        y: PLOT_BOTTOM - (val / maxC) * PLOT_HEIGHT
      }));

      const groupCumulativeSeries: LineSeries[] =
        viewMode === 'group'
          ? climberSeries
              .map((series) => {
                const points: PlotPoint[] = series.points.map((p, idx) => ({
                  x: getX(idx),
                  y: PLOT_BOTTOM - (p.cumulativeSends / maxC) * PLOT_HEIGHT,
                  label: String(p.cumulativeSends)
                }));
                return { id: series.climber.id, color: series.color, points, path: buildSvgPath(points) };
              })
              .filter((s) => s.points.length > 0)
          : [];

      const singleCumulativePoints: PlotPoint[] =
        viewMode === 'my'
          ? sessions.map((s, idx) => ({
              x: getX(idx),
              y: PLOT_BOTTOM - (s.cumulativeSends / maxC) * PLOT_HEIGHT,
              label: String(s.cumulativeSends)
            }))
          : [];

      const singleCumulativeSeries: LineSeries = {
        id: 'single-cumulative',
        color: '#34D399',
        points: singleCumulativePoints,
        path: buildSvgPath(singleCumulativePoints)
      };

      // Volume mode geometry
      const volumeGridlines: GridlineItem[] = [0, Math.round(maxVolume / 2), maxVolume].map(
        (val, i) => ({
          key: i,
          label: val,
          y: PLOT_BOTTOM - (val / maxVolume) * PLOT_HEIGHT
        })
      );
      const barWidth = Math.max(14, Math.min(28, (plotWidth / Math.max(numPoints, 1)) * 0.5));
      const volumeBars = sessions.map((s, idx) => {
        const cx = getX(idx);
        const totalH = (s.totalSends / maxVolume) * PLOT_HEIGHT;
        const flashH = s.totalSends > 0 ? (s.totalFlashes / s.totalSends) * totalH : 0;
        const regularH = totalH - flashH;
        return {
          key: s.date,
          x: cx - barWidth / 2,
          cx,
          barWidth,
          totalSends: s.totalSends,
          flashH,
          regularH,
          yFlashTop: PLOT_BOTTOM - flashH,
          yTotalTop: PLOT_BOTTOM - totalH
        };
      });

      return {
        chartWidth,
        plotRight,
        plotWidth,
        xLabels,
        gradeGridlines,
        groupGradeSeries,
        singleGradeSeries,
        cumulativeGridlines,
        groupCumulativeSeries,
        singleCumulativeSeries,
        volumeGridlines,
        volumeBars
      };
    }, [timelineData, viewMode, activeColor]);

    const chartTitle =
      timelineMode === 'grade'
        ? 'Peak grade sent per session chart'
        : timelineMode === 'cumulative'
        ? 'Cumulative sends trajectory chart'
        : 'Session volume sends and flashes bar chart';

    return (
      <div className="w-full overflow-x-auto no-scrollbar py-1">
        <div
          style={{ minWidth: `${Math.min(geometry.chartWidth, 680)}px`, height: `${CHART_HEIGHT}px` }}
          className="relative w-full"
        >
          <svg
            viewBox={`0 0 ${geometry.chartWidth} ${CHART_HEIGHT}`}
            className="w-full h-full block"
            role="img"
            aria-label={chartTitle}
          >
            <title>{chartTitle}</title>

            {timelineMode === 'grade' && (
              <>
                <ChartGridlines lines={geometry.gradeGridlines} plotRight={geometry.plotRight} />
                {viewMode === 'group' ? (
                  geometry.groupGradeSeries.map((series) => (
                    <ChartLineSeries
                      key={series.id}
                      series={series}
                      strokeWidth={2.5}
                      radius={4}
                      dotStrokeWidth={1.5}
                    />
                  ))
                ) : geometry.singleGradeSeries.points.length === 0 ? (
                  <text
                    x={PLOT_LEFT + geometry.plotWidth / 2}
                    y={PLOT_TOP + PLOT_HEIGHT / 2}
                    fill="#94A3B8"
                    fontSize="11"
                    textAnchor="middle"
                  >
                    No topped boulders in this period
                  </text>
                ) : (
                  <ChartLineSeries
                    series={geometry.singleGradeSeries}
                    strokeWidth={3}
                    radius={5}
                    dotStrokeWidth={2}
                    showPointLabels
                    labelOffsetY={10}
                  />
                )}
              </>
            )}

            {timelineMode === 'cumulative' && (
              <>
                <ChartGridlines lines={geometry.cumulativeGridlines} plotRight={geometry.plotRight} />
                {viewMode === 'group' ? (
                  geometry.groupCumulativeSeries.map((series) => (
                    <ChartLineSeries
                      key={series.id}
                      series={series}
                      strokeWidth={2.5}
                      radius={4}
                      dotStrokeWidth={1.5}
                    />
                  ))
                ) : (
                  <ChartLineSeries
                    series={geometry.singleCumulativeSeries}
                    strokeWidth={3}
                    radius={4.5}
                    dotStrokeWidth={2}
                    showPointLabels
                    labelOffsetY={9}
                  />
                )}
              </>
            )}

            {timelineMode === 'volume' && (
              <>
                <ChartGridlines lines={geometry.volumeGridlines} plotRight={geometry.plotRight} />
                {geometry.volumeBars.map((bar) => (
                  <g key={bar.key}>
                    {bar.regularH > 0 && (
                      <rect
                        x={bar.x}
                        y={bar.yTotalTop}
                        width={bar.barWidth}
                        height={bar.regularH}
                        fill="#34D399"
                        rx={bar.flashH > 0 ? 0 : 3}
                      />
                    )}
                    {bar.flashH > 0 && (
                      <rect
                        x={bar.x}
                        y={bar.yFlashTop}
                        width={bar.barWidth}
                        height={bar.flashH}
                        fill="#FBBF24"
                        rx={bar.regularH > 0 ? 0 : 3}
                      />
                    )}
                    {bar.totalSends > 0 && (
                      <text
                        x={bar.cx}
                        y={bar.yTotalTop - 6}
                        fill="#FFFFFF"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {bar.totalSends}
                      </text>
                    )}
                  </g>
                ))}
              </>
            )}

            {geometry.xLabels.map((item) => (
              <text
                key={item.key}
                x={item.x}
                y={PLOT_BOTTOM + 18}
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {item.label}
              </text>
            ))}
          </svg>
        </div>
      </div>
    );
  }
);

ProgressTimelineChart.displayName = 'ProgressTimelineChart';
