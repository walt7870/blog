# 最新技术事实核对

核对日期：2026-11-02。官方项目资料属于快速变化的版本快照；只记录已经核对的范围，没有运行模型或重现论文结果。

## Harness²

- GitHub HEAD `6868817518876de8fd170c6a8354daca273b6191`：[README](https://github.com/google-research/harness2/blob/6868817518876de8fd170c6a8354daca273b6191/README.md)。八类可编辑组件、固定权重、两个递归层次、三基准和作者报告数据来自该文件。
- [实验指南](https://github.com/google-research/harness2/blob/6868817518876de8fd170c6a8354daca273b6191/docs/EXPERIMENTS.md)：parallel各k个通用及领域候选，sequential按步骤迭代；同域顺序、跨域并发；未评分不计为零；公开基准评分标准和出网风险。
- [环境指南](https://github.com/google-research/harness2/blob/6868817518876de8fd170c6a8354daca273b6191/docs/SETUP.md)：基准Linux/Python3.12，其他依赖按基准；Codex关闭沙箱，网络限制需独立设置；工作台确定性demo无模型凭据。
- 虚构报告例子仅解释方法，不声称是官方基准数据；没有运行模型或访问账号。

## DeepInfer

- GitHub HEAD `553741557a57df44a46fb3ab72b6aafeaf945337`：[README](https://github.com/deepseek-ai/DeepInfer/blob/553741557a57df44a46fb3ab72b6aafeaf945337/README.md)：离线发布、模型和设备范围、未包含的服务组件、优化特性与基准规模。
- [示例说明](https://github.com/deepseek-ai/DeepInfer/blob/553741557a57df44a46fb3ab72b6aafeaf945337/examples/README.md)：默认模型及本地路径、下载、Prefill和Decode独立基准；示例实现 `offline_inference.py` 显示默认专家并行度8，不能推断单卡可运行。
- 确定性采样按README全部条件描述；不将结构约束等同于语义正确。仓库的完整KV cache系统缺失与模型运行需要KV状态可以同时成立。
- 设备和软件要求按仓库列出的条件记录；没有在SM100或昇腾950上构建、运行或测量。
