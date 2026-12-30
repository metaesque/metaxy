# WORK-ITEM: FARM-CONDUITS -- 200GbE MTU 9000/RoCEv2, USB/NFS Tuning & Schema

- id: FARM-CONDUITS
- kind: ops
- status: blocked
- touch_projects: agent
- after: HARNESS-BOOT
- hold_until: none
- urgency: 4
- impact: 5
- effort: M
- est_files: 6
- homomorphism: low
- ambiguity: low
- modality: hybrid_harness_and_script
- modality_rationale: ~5-6 agent Python modules/CLIs + 1:1 offline Seatbelt tests paired with a transactional --dry-run/--apply normalizer for out-of-tree METACLAW_CONFIG/data/hardware/*.json files; sequenced after HARNESS-BOOT unlocks agent

## 1. Context & Measured Baseline (magent conduits on 2026-12-29)

Live magent conduits auditing across control, compute, spark1, and spark2
surfaced three hardware/network bottlenecks and three benchmark-fidelity gaps:

1. **External SSD USB 2.0 Fallbacks (USB 480M / USB2-CABLE!):**
   - t7_1tb_gray on control (42 MB/s vs. 1,050 MB/s rated) and t9_1tb_black on
     compute (43 MB/s vs. 2,000 MB/s Gen 2x2 rated; ~1,000 MB/s single-lane
     10000M ceiling on AMD Ryzen USB4 controllers) enumerated on the 480 Mbps
     USB 2.0 companion bus despite 40Gbps USB4 cables, while t9_2tb_black on
     control negotiated USB 10000M (915 MB/s).
2. **Dual-Spark 200GbE ConnectX-7 DAC (10.99.0.1 <-> 10.99.0.2) at MTU 1500:**
   - Physical link trained at 200G, yet Netplan (99-dac-*.yaml) leaves default
     mtu 1500 (capping mlx5 RoCEv2 active_mtu at 1024 instead of its 4096
     architectural maximum), and neither perftest (ib_write_bw) nor iperf3 is
     provisioned by node_setup.py, forcing audit_conduits.py onto single-core
     py-tcp (1,301 MB/s).
3. **ClawDisk Peer NFSv4 Throughput Over 10.99.0.x:**
   - clawdisk_setup.py exports with rw,sync and default client nconnect=1,
     bounding 200GbE peer weight mirroring to ~1,000-1,115 MiB/s before NVMe
     SLC cache exhaustion.
4. **Probe Fidelity & Hardware Schema Unit Mix:**
   - Single-queue dd under-reports multi-queue PCIe 4.0 NVMe ceilings (2.8-3.6
     GB/s vs. ~7.0 GB/s), 4s single-stream HTTPS under-reports 1 Gbps WAN due
     to TCP slow-start (49 MB/s vs. ~123 MiB/s sustained), and
     METACLAW_CONFIG/data/hardware/*.json mixes GB/s (NVMe 7.0) with Gb/s (USB
     SSD 8.4, 16.0) under read_speed_gbps.

## 2. Mandatory Engineering Deliverables (agent + METACLAW_CONFIG Migration)

1. **200GbE MTU 9000, Tooling Provisioning, & Tuned NFSv4 (clawdisk_setup.py &
   node_setup.py):**
   - Emit mtu: 9000 in generated /etc/netplan/99-dac-*.yaml for >= 100Gbps DAC
     interfaces across peer nodes in lockstep, apply cleanly, and verify mlx5
     InfiniBand/RoCEv2 sysfs active_mtu reaches 4096.
   - Provision iperf3, perftest (ib_write_bw), and fio idempotently on Linux
     compute nodes during node setup.
   - Configure nconnect=8,rsize=1048576,wsize=1048576 on 10.99.0.x AutoFS
     NFSv4 mounts (unmounting stale 10.99.0.x shares first so Linux NFS
     superblock caching does not retain nconnect=1, and verifying active mount
     flags in /proc/mounts) plus optional async export profiles for
     regenerable model-cache shares.
2. **High-Fidelity Conduit Probes & USB Companion-Bus Diagnostics
   (agent/bin/audit_conduits.py):**
   - Prefer ib_write_bw (RoCEv2 RDMA) and multi-stream iperf3 (-P 4+) over
     py-tcp on DAC/mesh links when installed.
   - Map USB block devices to lsusb -t root-hub / port coordinates and recent
     xHCI dmesg training warnings, note the ~10Gbps single-lane AMD USB4 cap
     on Gen 2x2 drives (avoiding false 2,000 MB/s failure flags at 10000M), and
     add an opt-in --usb-reset helper that re-checks sysfs speed after reset
     and advises physical port/orientation swap if 480M persists.
   - Use multi-queue non-destructive fio read probes (iodepth=16..32, numjobs=4
     when fio is present, falling back to dd) for NVMe benchmarking and longer
     or parallel-stream WAN throughput sampling past TCP slow-start.
3. **Transactional Hardware Throughput Schema Normalizer (mxy.agent.hardware):**
   - Standardize storage throughput onto canonical read_speed_mbs /
     write_speed_mbs (MB/s decimal or explicit unit fields, retaining backward-
     compatible read adapters in Device / ComputeNode / HardwareRegistry) and
     provide a transactional --dry-run / --apply CLI normalizer to convert
     out-of-tree METACLAW_CONFIG/data/hardware/*.json records losslessly ahead
     of the 11 TB storage restructuring work.

## 3. Verification & Acceptance Gates

- 100% mocked offline Seatbelt unit tests green across agent (zero live root,
  netplan, apt, or USB ioctl mutations inside unit tests).
- Live post-apply host run verifies spark1 <-> spark2 MTU 9000 + RoCEv2
  active_mtu 4096, ib_write_bw / iperf3 / fio active in magent conduits,
  /proc/mounts showing nconnect=8 on 10.99.0.x shares, normalized MB/s ceilings
  across all hardware JSON records, and clear port coordinates for any 480M USB
  fallback drives.
