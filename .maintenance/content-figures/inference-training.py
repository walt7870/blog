import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from svg import S

# 1 profiler 采样窗口
s=S('prof-window-root',960,300,'profiler 的采样窗口：跳过、预热、记录','五个训练步依次经过 wait、warmup、active 三种状态。第 0 步跳过，第 1 步预热且结果丢弃，第 2 到 4 步记录，记录结束时导出一份时间线。之后的步骤照常训练，不再记录。')
s.text(32,46,'schedule(wait=1, warmup=1, active=3, repeat=1)','h')
s.text(32,78,'每个训练步结束时调用 prof.step()，profiler 靠它知道走到了哪一步。')
cells=[('第 0 步','wait','不记录','gray'),('第 1 步','warmup','记录后丢弃','orange'),('第 2 步','active','保留','green'),('第 3 步','active','保留','green'),('第 4 步','active','保留','green'),('第 5 步起','结束','不再记录','white')]
for i,(a,b,c,col) in enumerate(cells):
    s.box(32+i*151,110,141,92,col,a,b,c)
s.line('M334 222V232H775V222','b',arrow=False)
s.line('M555 232V250','b')
s.text(555,276,'on_trace_ready：这 3 步结束后导出时间线和汇总表','s','middle')
s.save('llm-inference/profiler-window.svg')

# 2 K8s 上的 GPU 切分方式
s=S('gpu-share-root',960,520,'四种让多个任务共用一张 GPU 的方式','时间切片：多个进程轮流使用整张卡，显存放在一起。MPS：多个进程经控制守护进程同时使用计算单元，设备插件给每份限定相同比例的显存和算力。MIG：硬件把卡分成几个实例，各有独立的计算单元和显存。vGPU：虚拟化层把卡分给多台虚拟机，每台有固定显存，计算部分可以按时间轮流，也可以建立在 MIG 分区上。')
s.text(32,46,'一张卡分给多个任务：分开的是什么','h')
s.text(32,78,'蓝色表示计算，绿色表示显存；实线框之间有隔开的部分，共用一个框表示不隔开。')
def panel(x,y,name,note):
    s.rect(x,y,438,190,'white'); s.text(x+20,y+30,name,'t'); s.text(x+20,y+175,note)
# time slicing
panel(32,100,'时间切片（time-slicing）','同一故障域：一个任务崩溃，其他任务跟着受影响')
for i,n in enumerate('ABCABC'): s.rect(52+i*66,146,62,40,'blue',r=4); s.text(83+i*66,172,n,'t','middle')
s.rect(52,194,392,50,'green'); s.text(248,224,'显存共用，谁先申请谁占，没有上限','s','middle')
# MPS
panel(490,100,'MPS','地址空间隔开，致命故障仍会波及共用这张卡的任务')
for i,n in enumerate('ABC'):
    s.rect(510+i*132,146,128,40,'blue',r=4); s.text(574+i*132,172,n+' 同时执行','s','middle')
    s.rect(510+i*132,194,128,50,'green',r=4); s.text(574+i*132,224,'限定 1/3','s','middle')
# MIG
panel(32,306,'MIG','硬件分区：计算、显存通路和故障都隔开')
for i,n in enumerate('ABC'):
    s.rect(52+i*134,346,124,100,'violet')
    s.rect(60+i*134,354,108,40,'blue',r=4); s.text(114+i*134,380,'实例 '+n,'s','middle')
    s.rect(60+i*134,400,108,38,'green',r=4); s.text(114+i*134,424,'专属显存','s','middle')
# vGPU
panel(490,306,'vGPU','交给虚拟机；需要宿主机管理软件和许可证')
for i,n in enumerate('ABC'):
    s.rect(510+i*132,346,128,66,'orange'); s.text(574+i*132,372,'虚拟机 '+n,'s','middle'); s.text(574+i*132,397,'固定显存','s','middle')
s.rect(510,420,392,34,'gray'); s.text(706,442,'vGPU 管理器：按时间轮流，或建在 MIG 上','s','middle')
s.save('llm-inference/gpu-sharing.svg')

# 3 机内拓扑
s=S('node-topo-root',960,600,'一台 8 卡 GPU 服务器内部的三条数据通路','GPU 之间经 NVSwitch 走 NVLink。每张 GPU 与靠近它的计算网卡经 PCIe 相连，GPUDirect RDMA 让网卡直接读写显存。存储数据从本地 NVMe 或存储网卡进来，GPUDirect Storage 让它直接进出显存，不在系统内存中转。图中只画出 8 张卡里的 2 张。')
s.text(32,46,'一台 8 卡服务器内部（只画出 2 张卡）','h')
s.text(32,78,'沿三种颜色各走一遍：机内卡间、跨机、读写存储。绿线和橙线都经过 PCIe。')
s.box(300,104,360,56,'violet','NVSwitch','机内任意两卡经它互通')
s.box(120,224,220,70,'blue','GPU 0','显存 HBM')
s.box(620,224,220,70,'blue','GPU 1','显存 HBM')
s.line('M230 220V132H296','d',both=True); s.line('M730 220V132H664','d',both=True)
s.text(244,200,'NVLink'); s.text(716,200,'NVLink','s','end')
s.box(120,356,220,56,'gray','PCIe 交换芯片'); s.box(620,356,220,56,'gray','PCIe 交换芯片')
s.line('M230 298V352','g',arrow=False); s.line('M730 298V352','g',arrow=False)
s.box(32,470,196,60,'green','计算网卡 0','接计算网络'); s.box(732,470,196,60,'green','计算网卡 1','接计算网络')
s.line('M150 466V298','b',both=True); s.line('M810 466V298','b',both=True)
s.line('M96 534V566','b'); s.line('M864 534V566','b')
s.box(370,340,220,88,'white','CPU 与系统内存','发起读写、做控制','普通路径在这里中转')
s.line('M344 384H366','g',arrow=False); s.line('M594 384H616','g',arrow=False)
s.box(284,470,196,60,'orange','本地 NVMe','数据缓存'); s.box(496,470,196,60,'orange','存储网卡','接存储网络')
s.line('M340 466L282 416','g',arrow=False); s.line('M620 466L678 416','g',arrow=False)
s.line('M382 466V448H300V292','c',both=True); s.line('M600 466V448H660V292','c',both=True)
s.line('M594 534V566','c')
s.text(114,584,'到其他服务器','s'); s.text(846,584,'到其他服务器','s','end'); s.text(580,584,'到共享存储','s','end')
s.line('M32 112H72','d',arrow=False); s.text(82,117,'NVLink')
s.line('M32 142H72','b',arrow=False); s.text(82,147,'GPUDirect RDMA')
s.line('M32 172H72','c',arrow=False); s.text(82,177,'GPUDirect Storage')
s.line('M752 112H792','g',arrow=False); s.text(802,117,'PCIe 连接')
s.save('model-training/node-topology.svg')

# 4 集群拓扑
s=S('cluster-topo-root',960,560,'按轨道布线的计算网络和独立的存储网络','每台服务器里编号相同的计算网卡接到同一台叶交换机，称为一条轨道。不同服务器的同号卡通信只经过一台叶交换机，跨轨道或跨组要经过脊交换机。存储网卡接到另一套交换机和共享存储，读数据和写检查点不占计算网络。')
s.text(32,46,'多台服务器：计算网络与存储网络分开','h')
s.text(32,78,'图中每台只画 2 张计算网卡；8 卡服务器按同样方式接出 8 条轨道。')
s.box(300,104,360,52,'violet','脊交换机层','跨轨道、跨组的流量经过这里')
s.box(170,206,240,56,'green','叶交换机 · 轨道 0','连各台的 0 号网卡')
s.box(550,206,240,56,'blue','叶交换机 · 轨道 1','连各台的 1 号网卡')
s.line('M290 202L400 160','g',arrow=False); s.line('M670 202L560 160','g',arrow=False)
xs=[40,345,650]
for i,x in enumerate(xs):
    s.rect(x,340,270,92,'white'); s.text(x+135,366,f'服务器 {"ABC"[i]}','t','middle')
    s.rect(x+16,380,114,38,'green',r=4); s.text(x+73,404,'0 号卡+网卡','s','middle')
    s.rect(x+140,380,114,38,'blue',r=4); s.text(x+197,404,'1 号卡+网卡','s','middle')
    s.line(f'M{x+73} 376C{x+73} 310 {230+i*60} 310 {230+i*60} 266','b',arrow=False)
    s.line(f'M{x+197} 376C{x+197} 300 {610+i*60} 330 {610+i*60} 266','a',arrow=False)
    s.line(f'M{x+135} 436V466','c',arrow=False)
s.line('M175 466H785','c',arrow=False)
s.line('M480 466V482','c')
s.box(230,486,500,56,'orange','存储交换机 → 共享存储','训练数据、检查点走这套网络（独立的存储网卡）')
s.save('model-training/cluster-topology.svg')
