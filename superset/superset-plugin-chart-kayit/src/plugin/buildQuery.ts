import { buildQueryContext, QueryFormData } from "@superset-ui/core";
export default function buildQuery(formData: QueryFormData) {
  return buildQueryContext(formData, (base) => [
    {
      ...base,
      columns: ["operation", "p95", "median_ms", "requests", "error_rate"],
      metrics: [],
      orderby: [],
      row_limit: 2,
    },
  ]);
}
