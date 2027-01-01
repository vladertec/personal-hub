// Only the map of companies needs this chart type, so other pages do not download it.
import { TreemapChart } from "echarts/charts";
import echarts from "./echarts-setup";

echarts.use([TreemapChart]);

export default echarts;
