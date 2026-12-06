export type Capability = {
  id: string;
  title: string;
  line: string;
  /** Concrete work behind the capability; shown on the detail page only. */
  done: string[];
  tech: string[];
  cases: string[];
  note?: { label: string; path: string };
  tone: string;
};

export const aiCapabilities: Capability[] = [
  { id: 'agent', title: 'Agent 应用与编排', tone: 'green', line: '让 agent 在权限与确认之内把事办完',
    done: ['企业工作台以插件扩展桌面应用，打通会议、任务与消息。', '飞书助手按发起人权限循环调用工具，限定轮次与时长。', '语音框架把编程任务委派给 Claude Code、Codex 等智能体，结果对应回各自的任务。'],
    tech: ['工具循环', '技能', '人工确认', '会话接续'], cases: ['ai-workbench', 'dsh-mobile', 'xiaoan-browser', 'livecode-duplex'] },
  { id: 'mcp', title: 'MCP 与工具授权', tone: 'blue', line: 'AI 工具代表本人访问企业系统',
    done: ['统一 MCP 网关与一键接入，授权只能缩小本人权限。', '子系统按接入清单声明能力与风险，不改平台代码。', '高风险操作生成待确认事项，调用可审计、可撤销。'],
    tech: ['MCP', 'OAuth 2 / PKCE', 'JWT / JWKS', '调用审计'], cases: ['feishu-workflow', 'ai-workbench'] },
  { id: 'context', title: '上下文工程与检索', tone: 'violet', line: '控制模型看到什么，答案能回到原文',
    done: ['上百个工具改为检索与调用两个入口按需发现。', '会议问答用关键词与向量混合检索，只基于原句作答并附引用。', '固定系统提示以利缓存，对话上下文设时间与长度上限。'],
    tech: ['工具按需发现', 'RAG', 'FTS5 + 向量', '原文引用'], cases: ['ai-workbench', 'memo-ai'] },
  { id: 'guard', title: 'Agent 运行时与护栏', tone: 'orange', line: '限制执行环境，让副作用可确认、可追溯',
    done: ['共享 GPU 的变更先加锁、备用端口冷启动验证，首次失败即回滚。', '读取外部内容后的写操作先原样列出，经同意才执行。', '签名更新、空闲安装与失败回退。'],
    tech: ['变更锁', '确认机制', '签名更新', '审计'], cases: ['livecode-duplex', 'feishu-workflow', 'ai-workbench'] },
  { id: 'eval', title: '评测与质量闭环', tone: 'blue', line: '用固定样本和达标线判断能不能发布',
    done: ['语音评测平台支持版本验收、分布式执行与样例级证据。', '客户问题按原音复现、先写判据再修复、整链回归。', '问题反馈进任务系统，上线后核对版本再请提交人验收。'],
    tech: ['CER / WER', '版本验收', '压测', '回归门禁'], cases: ['eval-platform', 'private-asr', 'feishu-workflow'] },
  { id: 'voice', title: '语音与实时多模态', tone: 'green', line: '流式识别、全双工对话与端侧语音',
    done: ['单卡上的普通、角色分离与目标说话人流式识别。', '全双工模型的批处理多会话服务端与 H20 延迟基准。', '端侧语音 SDK（安卓、鸿蒙）交付，含按数量离线授权与推理功耗优化。'],
    tech: ['ASR / TTS', '说话人处理', 'WebSocket / WebRTC', '端侧推理'], cases: ['private-asr', 'livecode-duplex', 'speech-sdk'] },
  { id: 'serving', title: '模型服务与推理工程', tone: 'violet', line: '在给定的卡和环境里把模型跑稳',
    done: ['昇腾 910B4 上的模型编译、单卡并发与加密交付。', 'H20 上的批处理多会话引擎与流式声码器。', '推理框架升级先在测试环境做同样本对照。'],
    tech: ['Ascend / GPU', '批处理推理', 'vLLM', '私有化部署'], cases: ['private-asr', 'livecode-duplex', 'amphion-cloud'] },
  { id: 'coding', title: 'AI Coding 工程化', tone: 'orange', line: '让编码 agent 进入日常交付且结果可核对',
    done: ['仓库规则约束生产操作，交接记录支撑多会话接力。', '准备、计划、检查做成脚本，人和 agent 走同一套。', '本机测试、真机与线上回读分级记录。'],
    tech: ['Claude Code', 'Codex', '仓库规则', '发布门禁'], cases: ['feishu-workflow', 'ai-workbench'], note: { label: 'AI 编程实战手记', path: '/docs/ai/ai-coding-practice/' } },
];

export const coreCapabilities: Capability[] = [
  { id: 'architecture', title: '系统与架构设计', tone: 'blue', line: '划清服务边界与数据所有权',
    done: ['营销云公共能力拆分与事件中心。', 'AI 能力云平台五服务职责划分。', '授权平台通用核心与企业层分离。'],
    tech: ['领域边界', '微服务', '插件架构'], cases: ['amphion-cloud', 'feishu-workflow', 'siwei-marketing-cloud'] },
  { id: 'fullstack', title: '后端与全栈工程', tone: 'violet', line: '从接口、数据到界面和客户端',
    done: ['政务审批的申报、审批回流与全景。', '工作台服务端从 Node 整体改写为 Rust。', '电商与企业管理后台的业务闭环。'],
    tech: ['Java', 'Go', 'Rust', 'Python', 'TypeScript / Vue'], cases: ['kjg-approval', 'ai-workbench', 'commerce'] },
  { id: 'data', title: '数据与分布式一致性', tone: 'green', line: '消息会重复、请求会中断时账仍然对',
    done: ['异步任务的事务发件箱与幂等结算。', '合同授权的额度行锁与数量流水。', '对接失败的重试、去重与对账。'],
    tech: ['PostgreSQL / MySQL', 'Redis', 'RocketMQ', 'Outbox'], cases: ['amphion-cloud', 'kjg-approval', 'siwei-marketing-cloud'] },
  { id: 'cloud', title: '云原生与发布运维', tone: 'blue', line: '可晋级、可回滚、可回读的发布',
    done: ['两家云上的 Kubernetes 部署与金丝雀发布。', '流水线与构建提速、隔离执行区。', '代码平台整体迁移与备份。'],
    tech: ['Kubernetes', 'Docker', 'GitLab CI', '可观测性'], cases: ['amphion-cloud', 'delivery-platform', 'gitlab-platform'] },
  { id: 'security', title: '安全与权限治理', tone: 'orange', line: '权限、密钥与敏感数据各有边界',
    done: ['签名私钥只在独立签发进程。', '敏感字段加密、盲索引检索与查看审计。', '按岗位授权与权限模型的预览迁移（团队协作）。'],
    tech: ['OAuth / SSO', '签名与验签', '字段加密', '最小权限'], cases: ['amphion-cloud', 'kjg-approval', 'feishu-workflow'] },
  { id: 'lead', title: '技术管理与交付', tone: 'violet', line: '带团队、定方案、对交付结果负责',
    done: ['营销云阶段担任后端负责人与开发组长。', '客户环境私有化部署与多轮版本交付。', '用验收口径区分已实现、候选与已上线。'],
    tech: ['团队管理', '方案评审', '私有化交付', '验收口径'], cases: ['siwei-marketing-cloud', 'marketing-cloud-private', 'private-asr'] },
];
