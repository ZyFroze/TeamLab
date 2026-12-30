import rawData from "./content.json";
import type { ProjectItem } from "../types";

export const sampleProjects = rawData.content.filter(
  (item) => item.content_type === "项目招募",
) as ProjectItem[];

export const projectTypes = ["课程小组作业", "学科竞赛", "科研训练", "创新创业项目"];

export const competitionGrades: Record<string, string> = {
  "COM-01": "A",
  "COM-02": "A",
  "COM-03": "A",
  "COM-04": "A",
  "COM-05": "A",
  "COM-06": "A",
};

export const featuredProjectIds = ["CUR-01", "COM-04", "RES-05"];

export const seedOwnedProjectIds = ["CUR-01", "COM-04"];

export const seedApplications = [
  {
    id: "APP-SEED-01",
    projectId: "CUR-01",
    applicantName: "林一",
    applicantMajor: "电子信息",
    role: "硬件协作",
    availability: "每周 4-6 小时",
    message: "做过基础电路实验，可以负责电路复核和测试记录。",
    status: "pending" as const,
    createdAt: "2026-11-18T19:30:00.000Z",
  },
  {
    id: "APP-SEED-02",
    projectId: "CUR-01",
    applicantName: "周宁",
    applicantMajor: "信息管理",
    role: "文档整理",
    availability: "每周 3-5 小时",
    message: "熟悉实验报告排版和引用检查，希望参与项目文档整理。",
    status: "pending" as const,
    createdAt: "2026-11-19T10:20:00.000Z",
  },
  {
    id: "APP-SEED-03",
    projectId: "COM-04",
    applicantName: "陈同学",
    applicantMajor: "信息管理与信息系统",
    role: "技术开发",
    availability: "每周 8 小时以上",
    message: "有 Python 和基础算法训练经历，希望参加限时训练。",
    status: "pending" as const,
    createdAt: "2026-11-18T14:00:00.000Z",
  },
];
