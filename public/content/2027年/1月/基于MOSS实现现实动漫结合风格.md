---
title: 基于MOSS实现现实动漫结合风格
date: 2027-01-02
cover: /img/d4.webp
desc: '用 MOSS-Image-heal 和 Photo × 2D Anime Collage LoRA 把现实场景与二次元人物结合：SFT50 的棉絮感、首次跑 681 秒的原因和最终工作流'
tags: ['AI绘图']
sticky: false
---

# 基于MOSS实现现实动漫结合风格

从 Krea2 白垩光 + MOSS 的工作流了解到 MOSS。这名字很有趣：我初中时期玩过几年水草缸造景，从小就喜欢苔藓和藻类，也经常在水族箱里使用这类生物。

而且它作为人工智能，与《流浪地球2》中叛乱的智能体效果并不好。这个模型的重绘方式会让图像看起来像是由一缕缕烟雾重叠构成的，迷幻的东西。

在 26 年最后一天，我找到了一款能将现实景观与 2D 动漫人物结合的 LoRA：`Photo_x_2D_Anime_Collage`。说来也很凑巧——从我接触光辉的第一个月，我就在寻找实景和二次元人物融合的方案；尝试过 Flux 和千问，效果不尽人意，屡屡放弃又屡屡尝试。

`Photo_x_2D_Anime_Collage` 需要 `MOSS_Image_Heal` 底模。我用了 int8 版本，这是最轻量化的版本；正常我的 6G 显存可能带不动。

## 一、MOSS SFT50 出现的图像质量问题

当时的目标是用 MOSS_SFT50 + Photo × 2D Anime Collage LoRA 画测试（因为 DS 说 MOSS_Image_Heal 我们跑不动），采样 50 步、CFG 3、er_sde/simple、1536×864，主要问题都出在“画面发软、发糊、像棉絮”：

![MOSS测试](../../../img/2027年/1月/基于MOSS实现现实动漫结合风格/1.png)

![MOSS测试](../../../img/2027年/1月/基于MOSS实现现实动漫结合风格/2.png)

不过画风真的吸引我继续研究下去，官方给的成品图很清晰。如果换到正确的底模估计会很好，但我得解决底模跑不动的问题。

在画这两版期间，用提示词和负向提示词引导解决以上问题。加强 soft focus、airbrush、fluffy edges、blurred background、neon purple hair、jewelry、bad hands 这类词，可以让线条更锐、颜色更稳，但无法把 SFT 底模下那种棉絮感彻底消掉；主要问题还是底模 LoRA 不配套。

最关键的线索是底模。Photo × 2D Anime Collage LoRA 官方推荐底模是 MOSS-Image-heal，我们当时却用 MOSS-Image-SFT-Q3_K_M.gguf。后来换成 heal 底模、保留同一套 LoRA 链，画面明显干净很多，棉絮感基本消失。

## 二、第一次跑 MOSS-Image-heal 为什么超级慢

第一次 MOSS-Image-heal 测试跑了 681 秒左右，最后在 KSampler 处报错，并没有出图。慢的原因主要不在采样，而在它进入采样前就一直在做 CPU 侧的重活：

- **Qwen3.5 9B 文本编码器放在 CPU 上。** 6GB 显存装不下 5.04GB 的 heal 模型加 9B 文本编码器，所以 qwen3.5_9b_w4a8_gptq.safetensors 只能以 CPU 方式加载和编码。冷启动时既要从磁盘加载 9B 权重，又要在 CPU 上跑预填充和文本编码，耗时非常长；当时提示词本身也不短，负向提示词也有近千字符。
- **16GB 系统内存也很紧张。** 5.04GB 的 int8 heal 权重、9B 文本编码器、ComfyUI 进程和其他缓存同时存在，剩下的物理内存一度只有约 2GB；Windows 开始频繁换页，CPU 一直在忙，但 GPU 长时间停留在几十 MiB、利用率 0%。这说明当时还卡在 CPU 加载或编码阶段，并没有在 GPU 上采样。
- **heal 权重比 SFT 的 Q3_K_M 更大。** SFT Q3_K_M 大约 2.9GB，heal int8_convrot 是 5.04GB，首次冷加载的磁盘开销更高，也会挤占内存。
- **旧的 MOSSImageUNETLoader 不兼容融合 qkv。** 首次尝试还叠加了一个加载器问题：旧自定义节点假设模型有分开的 proj.q/k/v，而 heal 权重是融合的 proj.qkv，直到第一次前向才报 `'NoneType' object has no attribute 'dtype'`。所以前面那 681 秒不仅慢，最后还是白等。
- **冷启动和热机差距巨大。** 换成核心 UNETLoader / CLIPLoader / VAELoader、修正采样节点之后，模型和 CLIP 都命中了 ComfyUI 缓存，1536×864、12 步只要约 140 秒，768×432 只要约 150 秒。如果直接对比冷启动和热机，会误以为 heal 本身非常慢，实际上主要是首次加载和 CPU 编码成本。

> 一句话：不是 heal 采样慢，而是 6GB 显卡被迫把 9B 文本编码器放在 CPU 上，再加上 5GB 模型冷加载和 16GB 内存换页；首次失败还叠加了旧加载器的兼容错误。

## 三、工作流与最终成品

moss_heal_int8_convrot 底模 + Photo_x_2D_Anime_Collage，50 step：

![MOSS测试](../../../img/2027年/1月/基于MOSS实现现实动漫结合风格/3.png)

### 完整工作流

```json
{
  "id": "5fd73d37-d327-4a18-b3a5-765f9994635b",
  "revision": 0,
  "last_node_id": 40,
  "last_link_id": 3325,
  "nodes": [
    {
      "id": 7,
      "type": "SaveImage",
      "pos": [532.6680110000002, -338.2776471952925],
      "size": [395.3907813562495, 510],
      "flags": {},
      "order": 13,
      "mode": 0,
      "properties": { "Node name for S&R": "SaveImage" },
      "inputs": [
        { "localized_name": "图片", "name": "images", "type": "IMAGE", "link": 11 },
        {
          "localized_name": "文件名前缀",
          "name": "filename_prefix",
          "type": "STRING",
          "widget": { "name": "filename_prefix" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "images", "name": "images", "type": "IMAGE", "links": null }],
      "title": "保存图 · MOSS-Image-heal 测试",
      "widgets_values": ["MOSS/MOSS_Heal_屋顶白发少女_测试"],
      "widgets_values_named": { "filename_prefix": "MOSS/MOSS_Heal_屋顶白发少女_测试" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 8,
      "type": "KSampler",
      "pos": [-160.15252444374994, -338.2776471952925],
      "size": [414.0513671875, 510],
      "flags": {},
      "order": 11,
      "mode": 0,
      "properties": {
        "Node name for S&R": "KSampler",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.8"
        }
      },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 43 },
        {
          "localized_name": "种子",
          "name": "seed",
          "type": "INT",
          "widget": { "name": "seed" },
          "link": null
        },
        {
          "localized_name": "步数",
          "name": "steps",
          "type": "INT",
          "widget": { "name": "steps" },
          "link": null
        },
        {
          "localized_name": "cfg",
          "name": "cfg",
          "type": "FLOAT",
          "widget": { "name": "cfg" },
          "link": null
        },
        {
          "localized_name": "采样器名称",
          "name": "sampler_name",
          "type": "COMBO",
          "widget": { "name": "sampler_name" },
          "link": null
        },
        {
          "localized_name": "调度器",
          "name": "scheduler",
          "type": "COMBO",
          "widget": { "name": "scheduler" },
          "link": null
        },
        { "localized_name": "正面条件", "name": "positive", "type": "CONDITIONING", "link": 4 },
        { "localized_name": "负面条件", "name": "negative", "type": "CONDITIONING", "link": 5 },
        { "localized_name": "Latent图像", "name": "latent_image", "type": "LATENT", "link": 1 },
        {
          "localized_name": "降噪",
          "name": "denoise",
          "type": "FLOAT",
          "widget": { "name": "denoise" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "Latent", "name": "LATENT", "type": "LATENT", "links": [6] }],
      "title": "KSampler · heal 修正后测试：12步 / CFG3 / er_sde simple",
      "widgets_values": [2027010226, "fixed", 50, 3.5, "euler", "sgm_uniform", 1],
      "widgets_values_named": {
        "seed": 2027010226,
        "control_after_generate": "fixed",
        "steps": 50,
        "cfg": 3.5,
        "sampler_name": "euler",
        "scheduler": "sgm_uniform",
        "denoise": 1
      },
      "color": "#222",
      "bgcolor": "#000"
    },
    {
      "id": 9,
      "type": "EmptyFlux2LatentImage",
      "pos": [-620.7570189000003, 655.792352804707],
      "size": [380, 320],
      "flags": {},
      "order": 0,
      "mode": 0,
      "properties": {
        "Node name for S&R": "EmptyFlux2LatentImage",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.8"
        }
      },
      "inputs": [
        {
          "localized_name": "width",
          "name": "width",
          "type": "INT",
          "widget": { "name": "width" },
          "link": null
        },
        {
          "localized_name": "height",
          "name": "height",
          "type": "INT",
          "widget": { "name": "height" },
          "link": null
        },
        {
          "localized_name": "batch_size",
          "name": "batch_size",
          "type": "INT",
          "widget": { "name": "batch_size" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "Latent", "name": "LATENT", "type": "LATENT", "links": [1] }],
      "title": "16:9 画幅 · 1536×864",
      "widgets_values": [1536, 864, 1],
      "widgets_values_named": { "width": 1536, "height": 864, "batch_size": 1 },
      "color": "#323",
      "bgcolor": "#535"
    },
    {
      "id": 10,
      "type": "CLIPTextEncode",
      "pos": [-720.7570189000003, 114.29635280470751],
      "size": [480, 296.5799999999999],
      "flags": {},
      "order": 6,
      "mode": 0,
      "properties": {
        "Node name for S&R": "CLIPTextEncode",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.8"
        }
      },
      "inputs": [
        {
          "localized_name": "文本",
          "name": "text",
          "type": "STRING",
          "widget": { "name": "text" },
          "link": null
        },
        { "localized_name": "clip", "name": "clip", "type": "CLIP", "link": 39 }
      ],
      "outputs": [
        { "localized_name": "条件", "name": "CONDITIONING", "type": "CONDITIONING", "links": [4] }
      ],
      "title": "正向提示词 · 屋顶白发少女（清晰版）",
      "widgets_values": [
        "Crisp, high-clarity 2D anime illustration on a sharp photographic background, 16:9 close-up. A pale young woman with very long wavy pale silvery-lavender hair and clear violet eyes occupies the right half of the frame, leaning forward on a dark rooftop parapet and a metal railing, looking at the viewer with tired half-lidded eyes and a quiet, wistful expression. Her bangs part enough to show both eyes clearly. She wears a plain charcoal-black oversized zip-up hoodie over a white shirt; only two small hairpins, one X-shaped and one crescent moon, clip her bangs; no jewelry or other accessories. Her pale lilac-white hair sweeps to the right in clean, individually readable locks with sharp tips. Behind her is a real, sharply photographed dense city apartment district in deep blue twilight: grey concrete apartment blocks with rows of clearly drawn lit windows, a wet rooftop, utility cables, street lamps and tiny city lights. She is clean flat cel-shaded 2D anime with hard, clean, thin black ink outlines, flat matte two-tone shadows, crisp eye linework, an unobstructed face, sharp clean eyes, no airbrushing, no soft shading, and a sharply cut-out edge. The background is a crisp photograph with sharp window edges, sharp concrete texture, clear architectural geometry and natural contrast. Clear night air, no snow, no rain, no floating particles, no mist, no glow, no bloom, no bokeh, no painterly brushwork, no blur. Sharp focus, crisp edges, clean lineart, high clarity."
      ],
      "widgets_values_named": {
        "text": "Crisp, high-clarity 2D anime illustration on a sharp photographic background, 16:9 close-up. A pale young woman with very long wavy pale silvery-lavender hair and clear violet eyes occupies the right half of the frame, leaning forward on a dark rooftop parapet and a metal railing, looking at the viewer with tired half-lidded eyes and a quiet, wistful expression. Her bangs part enough to show both eyes clearly. She wears a plain charcoal-black oversized zip-up hoodie over a white shirt; only two small hairpins, one X-shaped and one crescent moon, clip her bangs; no jewelry or other accessories. Her pale lilac-white hair sweeps to the right in clean, individually readable locks with sharp tips. Behind her is a real, sharply photographed dense city apartment district in deep blue twilight: grey concrete apartment blocks with rows of clearly drawn lit windows, a wet rooftop, utility cables, street lamps and tiny city lights. She is clean flat cel-shaded 2D anime with hard, clean, thin black ink outlines, flat matte two-tone shadows, crisp eye linework, an unobstructed face, sharp clean eyes, no airbrushing, no soft shading, and a sharply cut-out edge. The background is a crisp photograph with sharp window edges, sharp concrete texture, clear architectural geometry and natural contrast. Clear night air, no snow, no rain, no floating particles, no mist, no glow, no bloom, no bokeh, no painterly brushwork, no blur. Sharp focus, crisp edges, clean lineart, high clarity."
      },
      "color": "#232",
      "bgcolor": "#353"
    },
    {
      "id": 11,
      "type": "CLIPTextEncode",
      "pos": [-720.7570189, 461.7343528047071],
      "size": [479.99999999999983, 143.20000000000005],
      "flags": {},
      "order": 7,
      "mode": 0,
      "properties": {
        "Node name for S&R": "CLIPTextEncode",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.8"
        }
      },
      "inputs": [
        {
          "localized_name": "文本",
          "name": "text",
          "type": "STRING",
          "widget": { "name": "text" },
          "link": null
        },
        { "localized_name": "clip", "name": "clip", "type": "CLIP", "link": 40 }
      ],
      "outputs": [
        { "localized_name": "条件", "name": "CONDITIONING", "type": "CONDITIONING", "links": [5] }
      ],
      "title": "负向提示词 · 抗模糊/棉絮/杂饰",
      "widgets_values": [
        "soft focus, out of focus, blur, blurry edges, blurred background, shallow depth of field, bokeh, bloom, glow, hazy, haze, fog, mist, steam, smoke, snow, falling snowflakes, floating particles, dust, soft airbrush, airbrushed hair, fluffy white hair edges, fuzzy edges, white glowing outlines, smudged lineart, blurred lineart, rough sketch, pencil sketch, painterly, oil painting, watercolor, pastel, thick brush strokes, soft shading, dreamy haze, concept art, semi-realistic rendering, noise, grain, jpeg artifacts, low resolution, washed out colors, low contrast, oversaturated neon purple hair, magenta hair, hair covering eyes, bangs over eyes, obscured face, jewelry, earrings, chains, necklaces, extra straps, multiple hands, deformed fingers, long nails, missing sleeve, messy extra accessories, text, watermark, logo, signature, anime background, 3D render, plastic skin, bad anatomy, bad hands, extra fingers, cropped head, vignette"
      ],
      "widgets_values_named": {
        "text": "soft focus, out of focus, blur, blurry edges, blurred background, shallow depth of field, bokeh, bloom, glow, hazy, haze, fog, mist, steam, smoke, snow, falling snowflakes, floating particles, dust, soft airbrush, airbrushed hair, fluffy white hair edges, fuzzy edges, white glowing outlines, smudged lineart, blurred lineart, rough sketch, pencil sketch, painterly, oil painting, watercolor, pastel, thick brush strokes, soft shading, dreamy haze, concept art, semi-realistic rendering, noise, grain, jpeg artifacts, low resolution, washed out colors, low contrast, oversaturated neon purple hair, magenta hair, hair covering eyes, bangs over eyes, obscured face, jewelry, earrings, chains, necklaces, extra straps, multiple hands, deformed fingers, long nails, missing sleeve, messy extra accessories, text, watermark, logo, signature, anime background, 3D render, plastic skin, bad anatomy, bad hands, extra fingers, cropped head, vignette"
      },
      "color": "#322",
      "bgcolor": "#533"
    },
    {
      "id": 12,
      "type": "VAEDecode",
      "pos": [311.4885960937502, -338.2776471952925],
      "size": [200.4102300999998, 60],
      "flags": {},
      "order": 12,
      "mode": 0,
      "properties": {
        "Node name for S&R": "VAEDecode",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.8"
        }
      },
      "inputs": [
        { "localized_name": "Latent", "name": "samples", "type": "LATENT", "link": 6 },
        { "localized_name": "vae", "name": "vae", "type": "VAE", "link": 18 }
      ],
      "outputs": [
        { "localized_name": "图像", "name": "IMAGE", "type": "IMAGE", "links": [11, 22] }
      ],
      "color": "#322",
      "bgcolor": "#533"
    },
    {
      "id": 17,
      "type": "UNETLoader",
      "pos": [-1559.9648900000013, -338.2776471952925],
      "size": [383.58359375, 90],
      "flags": {},
      "order": 1,
      "mode": 0,
      "properties": { "Node name for S&R": "UNETLoader" },
      "inputs": [
        {
          "localized_name": "UNet名称",
          "name": "unet_name",
          "type": "COMBO",
          "widget": { "name": "unet_name" },
          "link": null
        },
        {
          "localized_name": "数据类型",
          "name": "weight_dtype",
          "type": "COMBO",
          "widget": { "name": "weight_dtype" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [19] }],
      "title": "底模 · MOSS-Image-heal int8 convrot（核心加载器）",
      "widgets_values": ["moss_image_heal_int8_convrot.safetensors", "default"],
      "widgets_values_named": {
        "unet_name": "moss_image_heal_int8_convrot.safetensors",
        "weight_dtype": "default"
      },
      "color": "#323",
      "bgcolor": "#535"
    },
    {
      "id": 18,
      "type": "CLIPLoader",
      "pos": [-1555.1814315500005, 349.7158235976468],
      "size": [465.6148437500002, 106],
      "flags": {},
      "order": 2,
      "mode": 0,
      "properties": { "Node name for S&R": "CLIPLoader" },
      "inputs": [
        {
          "localized_name": "CLIP名称",
          "name": "clip_name",
          "type": "COMBO",
          "widget": { "name": "clip_name" },
          "link": null
        },
        {
          "localized_name": "类型",
          "name": "type",
          "type": "COMBO",
          "widget": { "name": "type" },
          "link": null
        },
        {
          "localized_name": "设备",
          "name": "device",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "device" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "CLIP", "name": "CLIP", "type": "CLIP", "links": [39, 40] }],
      "title": "文本编码器 · Qwen3.5 9B w4a8 GPTQ（核心 CLIPLoader / CPU）",
      "widgets_values": ["qwen3.5_9b_w4a8_gptq.safetensors", "moss_image", "cpu"],
      "widgets_values_named": {
        "clip_name": "qwen3.5_9b_w4a8_gptq.safetensors",
        "type": "moss_image",
        "device": "cpu"
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 20,
      "type": "VAELoader",
      "pos": [-1459.5665878000002, 544.934352804707],
      "size": [370, 60],
      "flags": {},
      "order": 3,
      "mode": 0,
      "properties": { "Node name for S&R": "VAELoader" },
      "inputs": [
        {
          "localized_name": "vae名称",
          "name": "vae_name",
          "type": "COMBO",
          "widget": { "name": "vae_name" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "VAE", "name": "VAE", "type": "VAE", "links": [18] }],
      "title": "VAE · flux2-vae_small",
      "widgets_values": ["flux2-vae_small.safetensors"],
      "widgets_values_named": { "vae_name": "flux2-vae_small.safetensors" },
      "color": "#322",
      "bgcolor": "#533"
    },
    {
      "id": 22,
      "type": "SkipLayerGuidanceDiTSimple",
      "pos": [-1082.33988, -338.2776471952925],
      "size": [310, 170],
      "flags": { "collapsed": false },
      "order": 5,
      "mode": 0,
      "properties": {
        "Node name for S&R": "SkipLayerGuidanceDiTSimple",
        "cnr_id": "comfy-core",
        "ver": "0.41.0",
        "ue_properties": {
          "widget_ue_connectable": {
            "double_layers": true,
            "single_layers": true,
            "start_percent": true,
            "end_percent": true
          },
          "version": "7.8",
          "input_ue_unconnectable": {}
        }
      },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 19 },
        {
          "localized_name": "双层",
          "name": "double_layers",
          "type": "STRING",
          "widget": { "name": "double_layers" },
          "link": null
        },
        {
          "localized_name": "单层",
          "name": "single_layers",
          "type": "STRING",
          "widget": { "name": "single_layers" },
          "link": null
        },
        {
          "localized_name": "开始百分比",
          "name": "start_percent",
          "type": "FLOAT",
          "widget": { "name": "start_percent" },
          "link": null
        },
        {
          "localized_name": "结束百分比",
          "name": "end_percent",
          "type": "FLOAT",
          "widget": { "name": "end_percent" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [50] }],
      "widgets_values": ["", "22", 0, 0.5],
      "widgets_values_named": {
        "double_layers": "",
        "single_layers": "22",
        "start_percent": 0,
        "end_percent": 0.5
      },
      "color": "#323",
      "bgcolor": "#535"
    },
    {
      "id": 23,
      "type": "PreviewImage",
      "pos": [-160.15252444374994, 219.01652920706047],
      "size": [1088.2113167999996, 756.7758235976465],
      "flags": {},
      "order": 14,
      "mode": 0,
      "properties": { "Node name for S&R": "PreviewImage" },
      "inputs": [{ "localized_name": "图像", "name": "images", "type": "IMAGE", "link": 22 }],
      "outputs": [{ "localized_name": "images", "name": "images", "type": "IMAGE", "links": null }],
      "widgets_values": [],
      "widgets_values_named": {},
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 24,
      "type": "MarkdownNote",
      "pos": [1010.2525499999991, -491.716],
      "size": [560, 760],
      "flags": {},
      "order": 4,
      "mode": 0,
      "properties": {},
      "inputs": [],
      "outputs": [],
      "title": "说明 · MOSS-Image-heal 测试版（务必看）",
      "widgets_values": [
        "# MOSS-Image-heal 测试版（6GB 已验证）\n\n## 已验证链路\n\n`UNETLoader(heal int8 convrot) → SkipLayerGuidanceDiTSimple(single 22, 0–0.5) → quality_enhance 0.4 → detail_tweaker 0.35 → Photo × 2D Anime Collage 1.0 → KSampler → VAEDecode`\n\n- 文本编码器：Qwen3.5 9B w4a8 GPTQ，`type=moss_image`，device=cpu。\n- VAE：`flux2-vae_small.safetensors`。\n- 测试参数：1536×864，12 步，CFG 3，er_sde/simple，seed 2027010226 fixed，batch 1。\n- 实跑结果：`output/MOSS/_tests/Heal_core_fixed_768x432_12s_00001_.png` 与 `Heal_core_fixed_1536x864_12s_00001_.png`。\n- 热机（模型和 CLIP 已缓存）1536×864 12 步约 140 秒；首次加载/CPU 编码约 11 分钟。\n\n## 关键避坑：不要加 ModelSamplingSD3\n\n旧 MOSS SFT 的自定义节点（Rebel/GGUF）使用 multiplier=1000、原始 timestep，所以旧工作流里挂着 `ModelSamplingSD3(shift=5)`。\n\n核心 MOSS-Image 已经是 `shift=5.0, multiplier=1.0`，而且核心 `timestep_embedding` 内部会乘 1000；如果再接 `ModelSamplingSD3`，它的默认 `multiplier=1000` 会把时间步再放大一次，生成结果会是**纯噪声**（不是 OOM、不是 LoRA 或 SLG 的错）。本工作流已删掉 21 号 ModelSamplingSD3 节点。\n\n## 备注\n\n- 本文件是测试版：采样参数沿用 SFT 清晰版的 er_sde/simple 12 步，仅用于确认 heal 底模能加载并出图。\n- 官方 Photo × 2D Anime Collage LoRA 推荐参数是 50 步、CFG 3.5、euler/sgm_uniform；该组参数尚未实跑，若要出正式高质量图可在此基础上再测。\n- photo LoRA 推荐底模正是 MOSS-Image-heal；三个 LoRA 的顺序/强度与 SFT 清晰版一致。\n"
      ],
      "widgets_values_named": {
        "text": "# MOSS-Image-heal 测试版（6GB 已验证）\n\n## 已验证链路\n\n`UNETLoader(heal int8 convrot) → SkipLayerGuidanceDiTSimple(single 22, 0–0.5) → quality_enhance 0.4 → detail_tweaker 0.35 → Photo × 2D Anime Collage 1.0 → KSampler → VAEDecode`\n\n- 文本编码器：Qwen3.5 9B w4a8 GPTQ，`type=moss_image`，device=cpu。\n- VAE：`flux2-vae_small.safetensors`。\n- 测试参数：1536×864，12 步，CFG 3，er_sde/simple，seed 2027010226 fixed，batch 1。\n- 实跑结果：`output/MOSS/_tests/Heal_core_fixed_768x432_12s_00001_.png` 与 `Heal_core_fixed_1536x864_12s_00001_.png`。\n- 热机（模型和 CLIP 已缓存）1536×864 12 步约 140 秒；首次加载/CPU 编码约 11 分钟。\n\n## 关键避坑：不要加 ModelSamplingSD3\n\n旧 MOSS SFT 的自定义节点（Rebel/GGUF）使用 multiplier=1000、原始 timestep，所以旧工作流里挂着 `ModelSamplingSD3(shift=5)`。\n\n核心 MOSS-Image 已经是 `shift=5.0, multiplier=1.0`，而且核心 `timestep_embedding` 内部会乘 1000；如果再接 `ModelSamplingSD3`，它的默认 `multiplier=1000` 会把时间步再放大一次，生成结果会是**纯噪声**（不是 OOM、不是 LoRA 或 SLG 的错）。本工作流已删掉 21 号 ModelSamplingSD3 节点。\n\n## 备注\n\n- 本文件是测试版：采样参数沿用 SFT 清晰版的 er_sde/simple 12 步，仅用于确认 heal 底模能加载并出图。\n- 官方 Photo × 2D Anime Collage LoRA 推荐参数是 50 步、CFG 3.5、euler/sgm_uniform；该组参数尚未实跑，若要出正式高质量图可在此基础上再测。\n- photo LoRA 推荐底模正是 MOSS-Image-heal；三个 LoRA 的顺序/强度与 SFT 清晰版一致。\n"
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 37,
      "type": "LoraLoaderModelOnly",
      "pos": [-720.7570189, -36.561647195292494],
      "size": [440, 100],
      "flags": {},
      "order": 10,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 47 },
        {
          "localized_name": "LoRA名称",
          "name": "lora_name",
          "type": "COMBO",
          "widget": { "name": "lora_name" },
          "link": null
        },
        {
          "localized_name": "模型强度",
          "name": "strength_model",
          "type": "FLOAT",
          "widget": { "name": "strength_model" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [43] }],
      "title": "LoRA · Photo × 2D Anime Collage · 1.0",
      "widgets_values": ["MOSS__Photo_x_2D_Anime_Collage_MOSS_Heal_LoKr_BF16_V2.safetensors", 1],
      "widgets_values_named": {
        "lora_name": "MOSS__Photo_x_2D_Anime_Collage_MOSS_Heal_LoKr_BF16_V2.safetensors",
        "strength_model": 1
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 39,
      "type": "LoraLoaderModelOnly",
      "pos": [-720.7570189, -338.2776471952925],
      "size": [440, 100],
      "flags": {},
      "order": 8,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 50 },
        {
          "localized_name": "LoRA名称",
          "name": "lora_name",
          "type": "COMBO",
          "widget": { "name": "lora_name" },
          "link": null
        },
        {
          "localized_name": "模型强度",
          "name": "strength_model",
          "type": "FLOAT",
          "widget": { "name": "strength_model" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [3325] }],
      "title": "LoRA · quality enhance · 0.4",
      "widgets_values": ["MOSS__moss_quality_enhance_textslider_rank16.safetensors", 0.4],
      "widgets_values_named": {
        "lora_name": "MOSS__moss_quality_enhance_textslider_rank16.safetensors",
        "strength_model": 0.4
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 40,
      "type": "LoraLoaderModelOnly",
      "pos": [-720.7570189000004, -187.4196471952925],
      "size": [440, 100],
      "flags": {},
      "order": 9,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 3325 },
        {
          "localized_name": "LoRA名称",
          "name": "lora_name",
          "type": "COMBO",
          "widget": { "name": "lora_name" },
          "link": null
        },
        {
          "localized_name": "模型强度",
          "name": "strength_model",
          "type": "FLOAT",
          "widget": { "name": "strength_model" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [47] }],
      "title": "LoRA · detail tweaker · 0.35",
      "widgets_values": ["MOSS__moss_detail_tweaker_rank2.safetensors", 0.35],
      "widgets_values_named": {
        "lora_name": "MOSS__moss_detail_tweaker_rank2.safetensors",
        "strength_model": 0.35
      },
      "color": "#432",
      "bgcolor": "#653"
    }
  ],
  "links": [
    [6, 8, 0, 12, 0, "LATENT"],
    [11, 12, 0, 7, 0, "IMAGE"],
    [18, 20, 0, 12, 1, "VAE"],
    [19, 17, 0, 22, 0, "MODEL"],
    [22, 12, 0, 23, 0, "IMAGE"],
    [4, 10, 0, 8, 6, "CONDITIONING"],
    [5, 11, 0, 8, 7, "CONDITIONING"],
    [1, 9, 0, 8, 8, "LATENT"],
    [39, 18, 0, 10, 1, "CLIP"],
    [40, 18, 0, 11, 1, "CLIP"],
    [43, 37, 0, 8, 0, "MODEL"],
    [47, 40, 0, 37, 0, "MODEL"],
    [50, 22, 0, 39, 0, "MODEL"],
    [3325, 39, 0, 40, 0, "MODEL"]
  ],
  "groups": [
    {
      "id": 3,
      "title": "MOSS SFT50 · Photo × 2D Anime Collage",
      "bounding": [-1569.9648900000013, -408.2776471952925, 2508.023682356251, 1394.0699999999995],
      "color": "#3f789e",
      "flags": {}
    }
  ],
  "config": {},
  "extra": {
    "ds": { "scale": 0.6209213230591556, "offset": [1142.3541507390107, 532.41213597555] }
  },
  "version": 0.4
}
```
