import type { ChartProps } from "@superset-ui/core";
export default function transformProps({
  width,
  height,
  formData,
  queriesData,
}: ChartProps) {
  return {
    width,
    height,
    rows: queriesData[0].data,
    showMedian: formData.showMedian !== false,
  };
}
