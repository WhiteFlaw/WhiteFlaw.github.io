---
title: 6G显存下的白垩光工作流实现
date: 2027-01-02
cover: /img/d4.webp
desc: '6GB 显存下跑白垩光 + Krea2 工作流的取舍、中文招牌绘制实测，以及 K2 Turbo 写中文字的提示词技巧'
tags: ['AI绘图']
sticky: false
---

# 6G显存下的白垩光工作流实现

“白垩光”是一个 ComfyUI 插件的名字，不是一种风格。白垩光插件的作用在于把用户给出的简短提示词转化为自然语言长文提示词，输送给文本编码器，以达到更好的文生图效果。

插件本身并不会对图片的风格造成影响：把白垩光插件提供的提示词扩写节点替换为普通的 CLIP 文本编码节点，你会发现依然能生成相同画风的图片。这些风格由工作流中的 LoRA 来控制。

## 6GB 显存下的取舍

因为本地显存只有 6GB，所以我做了很多退而求其次的选择，但实测中，画面风格也几乎达到了白垩光示例工作流的效果：

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/4.png)

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/5.png)

全英文绘制测试：

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/6.png)

白垩光的原始示例推荐的是 Krea2 Turbo int8_convrot + Qwen3-VL 4B fp8 + 1920×1088 首采 8 步；我们为了让 6GB 显存的电脑能跑起来，主要把首采分辨率、底模和文编精度降低了，LoRA 顺序和采样参数基本没动。

### 标准档与 6GB 版的差别

| 项目       | 原始白垩光标准档                                                                                                                                      | 我们的 6GB 版（实际连线）                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 底模       | `krea2_turbo_int8_convrot.safetensors`，default、comfy kitchen attention                                                                              | `krea2_turbo-iq3_xxs.gguf`（IQ3_XXS GGUF，LoaderGGUF）                                                          |
| 文本编码器 | `qwen3vl_4b_fp8_scaled.safetensors`，device=default（GPU）                                                                                            | `qwen3vl_4b-iq4_xs.gguf`，device=cpu（GGUF/CPU）                                                                |
| VAE        | `qwen_image_vae.safetensors`                                                                                                                          | 相同                                                                                                            |
| 分辨率     | 16:9，**1920×1088**（约 2.09MP），batch 1                                                                                                             | 16:9，**1368×768**（1MP），batch 1                                                                              |
| 首采       | 8 步、CFG 1、euler/simple、denoise 1、负向清零                                                                                                        | 相同                                                                                                            |
| 二采       | 示例里 `LatentUpscaleBy ×1.4` + KSamplerAdvanced 12 步/start_at_step 6/CFG1/euler/simple 是 **bypass（未启用）**；如果启用，目标是约 2688×1523（4MP） | **已启用**：从 1368×768 放大 ×1.4 → 约 **1912×1072**（2MP），同样 12 步、从第 6 步开始、CFG1                    |
| 提示词     | K2EditorialBuilder 白垩光长文 + 触发词 `baka, wlop style`，不额外堆质量词                                                                             | 同一套，触发词仍为 `baka, wlop style`                                                                           |
| LoRA       | 6 个，LoraManager 同时作用于 MODEL 和 CLIP：`wlop` 0.4 → `light` 0.4 → `Krea2Rella` 0.4 → `KREA_MIDJ_1` 0.5 → `z3zz4-k2-4` 0.55 → `si_(wooupp)` 0.6   | 这 6 个的顺序和强度都在；但用的是 `LoraLoaderModelOnly`，**只作用于 MODEL，不作用于 CLIP**；`z3zz4` 换成了 k2-5 |
| 解码       | `XB_ROCmVAEDecode` 分块 320/32，并设置“卸载全量模型”                                                                                                  | 普通 `VAEDecode`（因为最终图只有 2MP）                                                                          |

## 中文文字的问题

现在的 6GB 版白垩光工作流的问题：

对于画面中的中文处理得不好。简单结构的中文还好，稍微复杂点的就会一堆笔画堆在一起。不过 K2 Turbo 绘制的中文不会粘连，也不会笔画混乱，笔画依旧是像个正常字一样紧凑地排在一起，但就不是个字。因为模型去绘制文字的时候本质是在绘制一些特定图案，Krea2 对 CJK 字形的先验更弱；给一个中文词，它往往生成“看起来像汉字”的伪字或把几个字粘在一起。

6GB 参数进一步放大了灾难：首采只有 1368×768（1MP）、8 步、IQ3_XXS，字在图上只占几十个像素，细笔画本来就难画准；二采只到 1912×1072，而且从第 6 步才开始，后面再放大并不会补回错的字形。

这张是单独做中英文文字绘制测试的结果，英文总是能做得很好（英文总共才 26 个形状）：

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/1.png)

招牌上复杂点的会变成伪中文；但有趣的是，一些结构复杂的热词反倒能绘制出来（蜜雪冰城？）……或许跟训练材料有关？

全中文绘制测试提示词：

```text
The only visible writing in the whole image is exactly these four clearly readable signs. On the centre-left, a tall golden-yellow vertical lightbox with a thin dark frame carries the exact Simplified Chinese characters "小板凳" in large, bold, clean, pale cream-white lettering, arranged vertically from top to bottom; the rest of that lightbox is blank. To its right, a huge red billboard carries the exact Simplified Chinese text "我在沂水" in large, bold, white characters, set as two stacked horizontal lines with "我在" on the upper line and "沂水" on the lower line. Lower left, a red sign with a white snowman mascot holding a cone carries the exact Simplified Chinese text "蜜雪冰城" in bold, white, horizontal characters. Under the big red billboard, a white horizontal shop fascia carries the exact Latin lettering "KCOFFEE" in bold black capitals, all seven letters together with no space. Every character is sharply formed, correctly proportioned, evenly spaced and fully legible. All other signboards, windows and awnings are plain glossy colour surfaces with no writing; there are no other letters, numbers, logos or symbols anywhere. The wet asphalt reflects only soft colour and light, not readable mirrored lettering.
```

## 英文文字绘制测试

我还做了单独英文绘制的测试：如果把所有需要绘制的文字改成英文，我猜没有任何问题：

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/2.png)

的确是的。

两次测试的工作流相同：

![DeepSeek鲸鱼娘冬日街景](../../../img/2027年/1月/基于Krea2和白垩光插件生成风格化海报/3.png)

全英文绘制测试提示词：

```text
A 4:3 cinematic anime key visual of a deserted modern Chinese shopping street on a cold winter night, contemporary glass-and-concrete storefronts, bright illuminated signboards in red, orange and white, frosted glass windows, striped awnings, a cluster of glossy deep-red heart-shaped balloons, a row of parked electric scooters, wet black asphalt reflecting the lights, a few soft snowflakes in the deep navy air. The street is completely empty and quiet, and only one person is here.

In the foreground right of centre, deepseek_whale_girl stands three-quarter length, turned to the viewer with a gentle warm smile, holding a steaming paper cup in her gloved hands. She has very long wavy deep blue hair with a pale blue gradient, an ahoge, gentle blue eyes, whale-fin ears and a long starry blue whale tail curling from behind her coat. She is wrapped up for the freezing night in a long heavy navy down parka with a high padded collar zipped to the chin, thick cream fur trim on the hood and cuffs, white toggle fasteners, a chunky cream knitted scarf, a white turtleneck, insulated navy winter trousers, fur-cuffed navy snow boots and dark gloves. Her hood is down and her hair falls loose around her shoulders; her head is bare. The parka falls to just above her knees and the scarf is wrapped high around her neck.

The only visible writing in the whole image is exactly four clearly readable signs. On the centre-left, a tall golden-yellow vertical lightbox with a thin dark frame carries the exact English word "GLOW" in large, bold, clean, pale cream-white sans-serif capitals, arranged vertically down the sign. To its right, a huge red billboard carries the exact English text "WINTER NIGHTS" in large, bold, white sans-serif capitals, set as two stacked horizontal lines with "WINTER" on the upper line and "NIGHTS" on the lower line. Lower left, a red sign with a white snowman mascot holding a cone carries the exact English text "HONEY SNOW" in bold, clean, white sans-serif capitals, arranged horizontally. Under the big red billboard, a white horizontal shop fascia carries the exact English text "KCOFFEE" in bold black capitals, all seven letters together with no space. Every letter is sharply formed, correctly proportioned, evenly spaced and fully legible. All other signboards, windows and awnings are plain glossy colour surfaces with no writing; there are no other letters, numbers, logos or symbols anywhere. The wet asphalt reflects only soft colour and light, not readable mirrored lettering.

Warm shop light contrasts with cold blue winter shadows. Fine linework, luminous snow, delicate falling flakes, clean composition, high-detail anime illustration, crisp face and hands, one character only, no watermark. The only visible text is exactly "GLOW", "WINTER NIGHTS", "HONEY SNOW" and "KCOFFEE".
```

## K2 Turbo 中文字的添加技巧

- **直接写简体中文字符本身，不要用拼音或英文转写。** 例如写“我在沂水”，不要写 WO ZAI YI SHUI。Qwen3-VL 能理解中文，但最终笔画由 K2 画出来。
- **一条招牌只放一小段文案。** 优先 2–4 个字，并选常用字；整张图里不要同时塞十几个小招牌。牌越多，注意力越分散，越容易出现伪字、漏笔画。
- **必须同时写清四件事：**
  - 位置：`on the centre-left`
  - 方向：`arranged vertically from top to bottom`
  - 字形：`bold, clean, cream-white sans-serif Chinese characters`
  - 内容：`the exact text "..."`，并用引号包住。
- **用正向描述限定“只有这些字”。** 写 The only visible writing is exactly... 和 All other signboards are blank colour panels with no lettering. 不要写 no text、no logo 这类与招牌需求冲突的话。
- **要写“画在场景里的招牌字”，不要写“text overlay”。** no text overlay 很容易被模型理解成“不要出现文字”，此后任何在招牌上写字的指令都会和它冲突。
- **文字周围要留出足够空间，牌子要显眼。** 竖牌、横牌和远景小字同时出现时，优先保住主牌的准确率，远处小牌只能写成抽象彩色灯块，否则会生成很多伪中文。
- **CFG=1 时，负向提示词基本无效。** 如果想用负向词压制乱码、乱字，要先考虑提高 CFG 的代价；Krea2 Turbo 常用 CFG1，所以主要靠正向提示词明确描述、降低画面复杂度，以及控制 LoRA 强度。
- **风格 LoRA 对字形影响很大。** baka, wlop style、AuroraNostalgia、影视柔光、风格滤镜等会把你要求的“干净无衬线”改成毛笔书法/发光字，也会增加笔画变形。要把中文写准，应降低这些风格 LoRA 的强度，尤其是柔光、滤镜、书法风格类。
- **低分辨率下的小字写不准。** 文字在画布上的可读像素太少；后期放大无法补回正确的笔画。最好让字在生成阶段就占到足够大的画面比例，或单独对招牌区域进行重绘。
- **不要把增加步数当作解决文字问题的主要手段。** 步数主要影响整体收敛和细节，无法修复因模型字形能力、LoRA 风格、分辨率不足而产生的错误笔画。
- **一次只改文案，并锁定其他变量。** seed、LoRA、分辨率、采样器不变，比较“写对了没”；否则无法判断是文案不行还是参数变了。
- **K2EditorialBuilder 的“画面英文文字”字段是给英文替换用的。** 中文文案建议直接走覆盖提示词，并确认 Builder 的“画幅”和实际采样画布一致，避免竖幅提示词用在横幅画布上。

可以直接这样写：

```text
The only visible writing in the image is exactly the Simplified Chinese text "XXXX" on the large sign at the centre-left, in bold, clean, cream-white sans-serif characters, arranged horizontally and fully legible. Every stroke is correctly formed and clearly spaced. All other signboards are blank coloured panels with no lettering. The sign lettering is painted as part of the scene, not a floating overlay. Deep focus, crisp sign edges, sharp clear background.
```

## 实测结论

在无 LoRA、纯招牌一采的测试里，英文四组招牌基本干净可读；同样条件下，中文 沂 和 凳 仍然会写错。这说明问题不全是底模“不会写汉字”，而是 K2 Turbo 对复杂、不常用中文字符的精确字形能力有限；风格 LoRA 和低分辨率会进一步放大问题。

如果要求中文招牌绝对准确，目前最稳的仍然是后期 PS/文字层，或者单独做文字、再用高分辨率招牌重绘；不要指望靠提示词把任意中文一次写准。

## 完整工作流

```json
{
  "id": "23069f36-935c-46a4-b2f0-844b3865e9b2",
  "revision": 0,
  "last_node_id": 41,
  "last_link_id": 61,
  "nodes": [
    {
      "id": 2,
      "type": "ShowText|pysssss",
      "pos": [463.96690070122645, -78.97170047583307],
      "size": [300, 150],
      "flags": {},
      "order": 12,
      "mode": 0,
      "properties": { "Node name for S&R": "ShowText|pysssss" },
      "inputs": [{ "localized_name": "text", "name": "text", "type": "STRING", "link": 36 }],
      "outputs": [
        {
          "localized_name": "字符串",
          "name": "STRING",
          "shape": 6,
          "type": "STRING",
          "links": null
        }
      ],
      "title": "白垩光自检报告",
      "widgets_values": ["篇幅 1272 词 / 18 段 / 色盘 None\n⚠ 首句画幅token缺失"],
      "widgets_values_named": { "text_0": "篇幅 1272 词 / 18 段 / 色盘 None\n⚠ 首句画幅token缺失" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 3,
      "type": "LoaderGGUF",
      "pos": [-17.399198597545976, 546.7699838353476],
      "size": [380, 60],
      "flags": {},
      "order": 0,
      "mode": 0,
      "properties": { "Node name for S&R": "LoaderGGUF" },
      "inputs": [
        {
          "localized_name": "gguf_name",
          "name": "gguf_name",
          "type": "COMBO",
          "widget": { "name": "gguf_name" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [50] }],
      "title": "Krea2 Turbo GGUF · iq3_xxs",
      "widgets_values": ["krea2_turbo-iq3_xxs.gguf"],
      "widgets_values_named": { "gguf_name": "krea2_turbo-iq3_xxs.gguf" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 4,
      "type": "ClipLoaderGGUF",
      "pos": [-17.399198597545976, 379.1314800901553],
      "size": [380, 108.86164424105823],
      "flags": {},
      "order": 1,
      "mode": 0,
      "properties": { "Node name for S&R": "ClipLoaderGGUF" },
      "inputs": [
        {
          "localized_name": "clip_name",
          "name": "clip_name",
          "type": "COMBO",
          "widget": { "name": "clip_name" },
          "link": null
        },
        {
          "localized_name": "type",
          "name": "type",
          "type": "COMBO",
          "widget": { "name": "type" },
          "link": null
        },
        {
          "localized_name": "device",
          "name": "device",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "device" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "CLIP", "name": "CLIP", "type": "CLIP", "links": [5] }],
      "title": "Krea2 文编 Qwen3-VL-4B (GGUF, CPU)",
      "widgets_values": ["qwen3vl_4b-iq4_xs.gguf", "krea2", "cpu"],
      "widgets_values_named": {
        "clip_name": "qwen3vl_4b-iq4_xs.gguf",
        "type": "krea2",
        "device": "cpu"
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 5,
      "type": "VAELoader",
      "pos": [-17.399198597545976, 243.07988980716112],
      "size": [380, 60],
      "flags": {},
      "order": 2,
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
      "outputs": [{ "localized_name": "VAE", "name": "VAE", "type": "VAE", "links": [13, 39] }],
      "title": "Krea2 VAE",
      "widgets_values": ["qwen_image_vae.safetensors"],
      "widgets_values_named": { "vae_name": "qwen_image_vae.safetensors" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 6,
      "type": "LoraLoaderModelOnly",
      "pos": [456.7766663262264, 939.1314800901553],
      "size": [360, 82],
      "flags": {},
      "order": 10,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 51 },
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [17] }],
      "title": "LoRA · wlop_c1-st4000.safetensors · 0.4",
      "widgets_values": ["Krea2__wlop_c1-st4000.safetensors", 0.4],
      "widgets_values_named": {
        "lora_name": "Krea2__wlop_c1-st4000.safetensors",
        "strength_model": 0.4
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 7,
      "type": "LoraLoaderModelOnly",
      "pos": [456.7766663262267, 827.1314800901553],
      "size": [360, 82],
      "flags": {},
      "order": 13,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 17 },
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [18] }],
      "title": "LoRA · light_c1-st2000.safetensors · 0.4",
      "widgets_values": ["Krea2__light_c1-st2000.safetensors", 0.4],
      "widgets_values_named": {
        "lora_name": "Krea2__light_c1-st2000.safetensors",
        "strength_model": 0.4
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 8,
      "type": "LoraLoaderModelOnly",
      "pos": [456.7766663262267, 715.1314800901553],
      "size": [360, 82],
      "flags": {},
      "order": 15,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 18 },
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [19] }],
      "title": "LoRA · Krea2Rella_c1-st8000.safetensors · 0.4",
      "widgets_values": ["Krea2__Krea2Rella_c1-st8000.safetensors", 0.4],
      "widgets_values_named": {
        "lora_name": "Krea2__Krea2Rella_c1-st8000.safetensors",
        "strength_model": 0.4
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 9,
      "type": "LoraLoaderModelOnly",
      "pos": [456.7766663262267, 603.1314800901553],
      "size": [360, 82],
      "flags": {},
      "order": 17,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 19 },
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [20] }],
      "title": "LoRA · KREA_MIDJ_1.safetensors · 0.5",
      "widgets_values": ["Krea2__KREA_MIDJ_1.safetensors", 0.5],
      "widgets_values_named": {
        "lora_name": "Krea2__KREA_MIDJ_1.safetensors",
        "strength_model": 0.5
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 10,
      "type": "LoraLoaderModelOnly",
      "pos": [456.4899475762267, 491.1314800901553],
      "size": [360.28671875, 82],
      "flags": {},
      "order": 18,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 20 },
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [21] }],
      "title": "LoRA · z3zz4-k2-5_c1-st6000.safetensors · 0.55",
      "widgets_values": ["Krea2__z3zz4-k2-5_c1-st6000.safetensors", 0.55],
      "widgets_values_named": {
        "lora_name": "Krea2__z3zz4-k2-5_c1-st6000.safetensors",
        "strength_model": 0.55
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 11,
      "type": "LoraLoaderModelOnly",
      "pos": [458.5025452324767, 379.1314800901553],
      "size": [363.4517578125, 82],
      "flags": {},
      "order": 19,
      "mode": 0,
      "properties": { "Node name for S&R": "LoraLoaderModelOnly" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 21 },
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
      "outputs": [
        { "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [49, 53] }
      ],
      "title": "LoRA · si_(wooupp)_000001000.safetensors · 0.6",
      "widgets_values": ["Krea2__si_wooupp_000001000.safetensors", 0.6],
      "widgets_values_named": {
        "lora_name": "Krea2__si_wooupp_000001000.safetensors",
        "strength_model": 0.6
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 12,
      "type": "PrimitiveStringMultiline",
      "pos": [-17.399198597545976, -296],
      "size": [380, 90],
      "flags": {},
      "order": 3,
      "mode": 0,
      "properties": { "Node name for S&R": "PrimitiveStringMultiline" },
      "inputs": [
        {
          "localized_name": "值",
          "name": "value",
          "type": "STRING",
          "widget": { "name": "value" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "字符串", "name": "STRING", "type": "STRING", "links": [3] }],
      "title": "LoRA 触发词（生图前拼到提示词前）",
      "widgets_values": ["baka, wlop style"],
      "widgets_values_named": { "value": "baka, wlop style" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 13,
      "type": "StringConcatenate",
      "pos": [463.96690070122645, -298],
      "size": [300, 166],
      "flags": {},
      "order": 11,
      "mode": 0,
      "properties": { "Node name for S&R": "StringConcatenate" },
      "inputs": [
        {
          "localized_name": "字符串A",
          "name": "string_a",
          "type": "STRING",
          "widget": { "name": "string_a" },
          "link": 3
        },
        {
          "localized_name": "字符串B",
          "name": "string_b",
          "type": "STRING",
          "widget": { "name": "string_b" },
          "link": 35
        },
        {
          "localized_name": "分隔符",
          "name": "delimiter",
          "type": "STRING",
          "widget": { "name": "delimiter" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "字符串", "name": "STRING", "type": "STRING", "links": [4] }],
      "title": "LoRA 触发词 + 白垩光长文",
      "widgets_values": ["", "", ", "],
      "widgets_values_named": { "string_a": "", "string_b": "", "delimiter": ", " },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 14,
      "type": "CLIPTextEncode",
      "pos": [816.8407218349877, -296],
      "size": [300, 166],
      "flags": {},
      "order": 14,
      "mode": 0,
      "properties": { "Node name for S&R": "CLIPTextEncode" },
      "inputs": [
        {
          "localized_name": "文本",
          "name": "text",
          "type": "STRING",
          "widget": { "name": "text" },
          "link": 4
        },
        { "localized_name": "clip", "name": "clip", "type": "CLIP", "link": 5 }
      ],
      "outputs": [
        {
          "localized_name": "条件",
          "name": "CONDITIONING",
          "type": "CONDITIONING",
          "links": [25, 44, 54]
        }
      ],
      "title": "正向编码（触发词 + 白垩光长文）",
      "widgets_values": [""],
      "widgets_values_named": { "text": "" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 16,
      "type": "ResolutionSelector",
      "pos": [816.8407218349876, -78.97170047583307],
      "size": [300.0000000000002, 150],
      "flags": {},
      "order": 4,
      "mode": 0,
      "properties": { "Node name for S&R": "ResolutionSelector" },
      "inputs": [
        {
          "localized_name": "宽高比",
          "name": "aspect_ratio",
          "type": "COMBO",
          "widget": { "name": "aspect_ratio" },
          "link": null
        },
        {
          "localized_name": "百万像素",
          "name": "megapixels",
          "type": "FLOAT",
          "widget": { "name": "megapixels" },
          "link": null
        },
        {
          "localized_name": "倍数",
          "name": "multiple",
          "type": "INT",
          "widget": { "name": "multiple" },
          "link": null
        },
        {
          "localized_name": "预览",
          "name": "preview",
          "shape": 7,
          "type": "RESOLUTION_PREVIEW",
          "widget": { "name": "preview" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "宽度", "name": "width", "type": "INT", "links": [9] },
        { "localized_name": "高度", "name": "height", "type": "INT", "links": [10] }
      ],
      "title": "画幅 / 像素（6GB：16:9 · 1MP）",
      "widgets_values": ["16:9 (Widescreen)", 1, 8],
      "widgets_values_named": {
        "aspect_ratio": "16:9 (Widescreen)",
        "megapixels": 1,
        "multiple": 8
      },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 17,
      "type": "EmptyLatentImage",
      "pos": [1159.3931562499988, -78.97170047583307],
      "size": [230, 150],
      "flags": {},
      "order": 8,
      "mode": 0,
      "properties": { "Node name for S&R": "EmptyLatentImage" },
      "inputs": [
        {
          "localized_name": "宽度",
          "name": "width",
          "type": "INT",
          "widget": { "name": "width" },
          "link": 9
        },
        {
          "localized_name": "高度",
          "name": "height",
          "type": "INT",
          "widget": { "name": "height" },
          "link": 10
        },
        {
          "localized_name": "批量大小",
          "name": "batch_size",
          "type": "INT",
          "widget": { "name": "batch_size" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "Latent", "name": "LATENT", "type": "LATENT", "links": [56] }
      ],
      "widgets_values": [1344, 768, 1],
      "widgets_values_named": { "width": 1344, "height": 768, "batch_size": 1 },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 19,
      "type": "VAEDecode",
      "pos": [2595.3391197916662, -292.66666666666686],
      "size": [180, 50],
      "flags": {},
      "order": 25,
      "mode": 0,
      "properties": { "Node name for S&R": "VAEDecode" },
      "inputs": [
        { "localized_name": "Latent", "name": "samples", "type": "LATENT", "link": 27 },
        { "localized_name": "vae", "name": "vae", "type": "VAE", "link": 13 }
      ],
      "outputs": [
        { "localized_name": "图像", "name": "IMAGE", "type": "IMAGE", "links": [14, 15] }
      ],
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 20,
      "type": "PreviewImage",
      "pos": [1827.6283961737709, 139.59403956924456],
      "size": [1131.1624814303957, 772.4683195592277],
      "flags": {},
      "order": 26,
      "mode": 0,
      "properties": { "Node name for S&R": "PreviewImage" },
      "inputs": [{ "localized_name": "图像", "name": "images", "type": "IMAGE", "link": 14 }],
      "outputs": [{ "localized_name": "images", "name": "images", "type": "IMAGE", "links": null }],
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 21,
      "type": "SaveImage",
      "pos": [2595.3391197916662, -197.5000000000001],
      "size": [360, 276.52829952416704],
      "flags": {},
      "order": 27,
      "mode": 0,
      "properties": { "Node name for S&R": "SaveImage" },
      "inputs": [
        { "localized_name": "图片", "name": "images", "type": "IMAGE", "link": 15 },
        {
          "localized_name": "文件名前缀",
          "name": "filename_prefix",
          "type": "STRING",
          "widget": { "name": "filename_prefix" },
          "link": null
        }
      ],
      "outputs": [{ "localized_name": "images", "name": "images", "type": "IMAGE", "links": [] }],
      "widgets_values": ["Krea2_Baieguan_Standard_6LoRA"],
      "widgets_values_named": { "filename_prefix": "Krea2_Baieguan_Standard_6LoRA" },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 22,
      "type": "MarkdownNote",
      "pos": [872.2025312499987, 721.131480090155],
      "size": [900, 300],
      "flags": {},
      "order": 5,
      "mode": 0,
      "properties": {},
      "inputs": [],
      "outputs": [],
      "title": "白垩光标准档 · 说明",
      "widgets_values": [
        "## Krea2 白垩光标准档 · 6 LoRA（6GB GGUF 版）\n\n**提示词**：K2EditorialBuilder（白垩光长文）→ 前面拼上触发词 `baka, wlop style` → CLIPTextEncode；不加额外质量词（与原标准档一致）。\n\n**LoRA 链（原标准档顺序/强度）**：wlop_c1-st4000 0.4 → light_c1-st2000 0.4 → Krea2Rella_c1-st8000 0.4 → KREA_MIDJ_1 0.5 → z3zz4 0.55 → si_(wooupp)_000001000 0.6。注意：z3zz4 用的是你手头的 **k2-5_c1-st6000 新版**（原档是 k2-4_c1-st5000）。\n\n**与原标准档的差异**：原档是 1920×1088 首采 + LatentUpscaleBy 1.4 + KSamplerAdvanced 12 步二采（4MP，6GB 跑不了）。这里保留单采 8 步 CFG1 euler/simple、16:9 1MP（1368×768）、GGUF iq3_xxs、Qwen3-VL GGUF 文编（cpu）。\n\n**速度参考**（本机 6GB，白垩光 2473 tokens，2 LoRA 时）：热机约 11:25（采样 8:00 + 编码约 2:35）；6 个 LoRA 会更慢一些。想快可减少 LoRA 或降低 megapixels。\n\n**已装**：Comfyui-K2-Editorial v1.22.2；素材 LoRA 全部在 models/loras（wlop/light/Krea2Rella/KREA_MIDJ_1/z3zz4-k2-5/si_(wooupp)/krea2-masterpieces-v51/Krea_2_in_real/NIJISIS/kazutake/kieed/艾丽妮 + MOSS 一批）。"
      ],
      "widgets_values_named": {
        "text": "## Krea2 白垩光标准档 · 6 LoRA（6GB GGUF 版）\n\n**提示词**：K2EditorialBuilder（白垩光长文）→ 前面拼上触发词 `baka, wlop style` → CLIPTextEncode；不加额外质量词（与原标准档一致）。\n\n**LoRA 链（原标准档顺序/强度）**：wlop_c1-st4000 0.4 → light_c1-st2000 0.4 → Krea2Rella_c1-st8000 0.4 → KREA_MIDJ_1 0.5 → z3zz4 0.55 → si_(wooupp)_000001000 0.6。注意：z3zz4 用的是你手头的 **k2-5_c1-st6000 新版**（原档是 k2-4_c1-st5000）。\n\n**与原标准档的差异**：原档是 1920×1088 首采 + LatentUpscaleBy 1.4 + KSamplerAdvanced 12 步二采（4MP，6GB 跑不了）。这里保留单采 8 步 CFG1 euler/simple、16:9 1MP（1368×768）、GGUF iq3_xxs、Qwen3-VL GGUF 文编（cpu）。\n\n**速度参考**（本机 6GB，白垩光 2473 tokens，2 LoRA 时）：热机约 11:25（采样 8:00 + 编码约 2:35）；6 个 LoRA 会更慢一些。想快可减少 LoRA 或降低 megapixels。\n\n**已装**：Comfyui-K2-Editorial v1.22.2；素材 LoRA 全部在 models/loras（wlop/light/Krea2Rella/KREA_MIDJ_1/z3zz4-k2-5/si_(wooupp)/krea2-masterpieces-v51/Krea_2_in_real/NIJISIS/kazutake/kieed/艾丽妮 + MOSS 一批）。"
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 23,
      "type": "LatentUpscaleBy",
      "pos": [1821.959171874999, -298],
      "size": [285.0435546875, 90],
      "flags": {},
      "order": 21,
      "mode": 0,
      "properties": {
        "Node name for S&R": "LatentUpscaleBy",
        "cnr_id": "comfy-core",
        "ver": "0.12.3",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.5.2"
        }
      },
      "inputs": [
        { "localized_name": "Latent", "name": "samples", "type": "LATENT", "link": 57 },
        {
          "localized_name": "缩放算法",
          "name": "upscale_method",
          "type": "COMBO",
          "widget": { "name": "upscale_method" },
          "link": null
        },
        {
          "localized_name": "缩放比例",
          "name": "scale_by",
          "type": "FLOAT",
          "widget": { "name": "scale_by" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "Latent", "name": "LATENT", "type": "LATENT", "links": [23] }
      ],
      "title": "二采：Latent 放大 1.4×（官方标准档）",
      "widgets_values": ["bicubic", 1.4],
      "widgets_values_named": { "upscale_method": "bicubic", "scale_by": 1.4 },
      "color": "#323",
      "bgcolor": "#535"
    },
    {
      "id": 24,
      "type": "KSamplerAdvanced",
      "pos": [2179.9928958333326, -292.66666666666686],
      "size": [359.9999999999999, 379.6949661908338],
      "flags": {},
      "order": 23,
      "mode": 0,
      "properties": {
        "Node name for S&R": "KSamplerAdvanced",
        "cnr_id": "comfy-core",
        "ver": "0.26.0",
        "ue_properties": {
          "widget_ue_connectable": {},
          "input_ue_unconnectable": {},
          "version": "7.3"
        }
      },
      "inputs": [
        { "label": "模型", "localized_name": "模型", "name": "model", "type": "MODEL", "link": 49 },
        {
          "label": "添加噪波",
          "localized_name": "添加噪波",
          "name": "add_noise",
          "type": "COMBO",
          "widget": { "name": "add_noise" },
          "link": null
        },
        {
          "label": "随机种",
          "localized_name": "随机种",
          "name": "noise_seed",
          "type": "INT",
          "widget": { "name": "noise_seed" },
          "link": 61
        },
        {
          "label": "步数",
          "localized_name": "步数",
          "name": "steps",
          "type": "INT",
          "widget": { "name": "steps" },
          "link": null
        },
        {
          "label": "CFG",
          "localized_name": "cfg",
          "name": "cfg",
          "type": "FLOAT",
          "widget": { "name": "cfg" },
          "link": null
        },
        {
          "label": "采样器",
          "localized_name": "采样器名称",
          "name": "sampler_name",
          "type": "COMBO",
          "widget": { "name": "sampler_name" },
          "link": null
        },
        {
          "label": "调度器",
          "localized_name": "调度器",
          "name": "scheduler",
          "type": "COMBO",
          "widget": { "name": "scheduler" },
          "link": null
        },
        {
          "label": "正面条件",
          "localized_name": "正面条件",
          "name": "positive",
          "type": "CONDITIONING",
          "link": 25
        },
        {
          "label": "负面条件",
          "localized_name": "负面条件",
          "name": "negative",
          "type": "CONDITIONING",
          "link": 46
        },
        {
          "label": "Latent",
          "localized_name": "Latent图像",
          "name": "latent_image",
          "type": "LATENT",
          "link": 23
        },
        {
          "label": "开始降噪步数",
          "localized_name": "开始步数",
          "name": "start_at_step",
          "type": "INT",
          "widget": { "name": "start_at_step" },
          "link": null
        },
        {
          "label": "结束降噪步数",
          "localized_name": "结束步数",
          "name": "end_at_step",
          "type": "INT",
          "widget": { "name": "end_at_step" },
          "link": null
        },
        {
          "label": "返回噪波",
          "localized_name": "返回剩余噪波",
          "name": "return_with_leftover_noise",
          "type": "COMBO",
          "widget": { "name": "return_with_leftover_noise" },
          "link": null
        }
      ],
      "outputs": [
        {
          "label": "Latent",
          "localized_name": "Latent",
          "name": "LATENT",
          "type": "LATENT",
          "links": [27]
        }
      ],
      "title": "二采精修：12 步 / start 6 / CFG 1 / euler simple",
      "widgets_values": [
        "enable",
        20261230,
        "fixed",
        12,
        1,
        "euler",
        "simple",
        6,
        10000,
        "disable"
      ],
      "widgets_values_named": {
        "add_noise": "enable",
        "noise_seed": 20261230,
        "control_after_generate": "fixed",
        "steps": 12,
        "cfg": 1,
        "sampler_name": "euler",
        "scheduler": "simple",
        "start_at_step": 6,
        "end_at_step": 10000,
        "return_with_leftover_noise": "disable"
      }
    },
    {
      "id": 29,
      "type": "K2EditorialBuilder",
      "pos": [-17.399198597545976, -158.97170047583307],
      "size": [380, 326],
      "flags": {},
      "order": 9,
      "mode": 0,
      "properties": { "Node name for S&R": "K2EditorialBuilder" },
      "inputs": [
        {
          "localized_name": "随机种子",
          "name": "随机种子",
          "type": "INT",
          "widget": { "name": "随机种子" },
          "link": 59
        },
        {
          "localized_name": "每次重随机",
          "name": "每次重随机",
          "type": "BOOLEAN",
          "widget": { "name": "每次重随机" },
          "link": null
        },
        {
          "localized_name": "角色",
          "name": "角色",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "角色" },
          "link": null
        },
        {
          "localized_name": "母题",
          "name": "母题",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "母题" },
          "link": null
        },
        {
          "localized_name": "画幅",
          "name": "画幅",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "画幅" },
          "link": null
        },
        {
          "localized_name": "服装",
          "name": "服装",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "服装" },
          "link": null
        },
        {
          "localized_name": "单品",
          "name": "单品",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "单品" },
          "link": null
        },
        {
          "localized_name": "覆盖提示词",
          "name": "覆盖提示词",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "覆盖提示词" },
          "link": null
        },
        {
          "localized_name": "画面英文文字",
          "name": "画面英文文字",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "画面英文文字" },
          "link": null
        },
        {
          "localized_name": "画面不显示英文",
          "name": "画面不显示英文",
          "shape": 7,
          "type": "BOOLEAN",
          "widget": { "name": "画面不显示英文" },
          "link": null
        },
        {
          "localized_name": "画面文字模式",
          "name": "画面文字模式",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "画面文字模式" },
          "link": null
        },
        {
          "localized_name": "角色随机池",
          "name": "角色随机池",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "角色随机池" },
          "link": null
        },
        {
          "localized_name": "角色随机作品",
          "name": "角色随机作品",
          "shape": 7,
          "type": "STRING",
          "widget": { "name": "角色随机作品" },
          "link": null
        },
        {
          "localized_name": "场景随机池",
          "name": "场景随机池",
          "shape": 7,
          "type": "COMBO",
          "widget": { "name": "场景随机池" },
          "link": null
        },
        {
          "localized_name": "LORA服装触发词",
          "name": "LORA服装触发词",
          "shape": 7,
          "type": "BOOLEAN",
          "widget": { "name": "LORA服装触发词" },
          "link": null
        },
        {
          "localized_name": "锁定发色",
          "name": "锁定发色",
          "shape": 7,
          "type": "BOOLEAN",
          "widget": { "name": "锁定发色" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "提示词", "name": "提示词", "type": "STRING", "links": [35] },
        { "localized_name": "自检报告", "name": "自检报告", "type": "STRING", "links": [36] },
        { "localized_name": "元数据", "name": "元数据", "type": "STRING", "links": null }
      ],
      "title": "白垩光长文出题（K2）",
      "widgets_values": [
        20261230,
        false,
        "laevatain_(arknights)",
        "k2d9_roofwind",
        "9:16",
        "自动（跟随母题）",
        "",
        "",
        "",
        false,
        "全部替换",
        "关闭",
        "",
        "关闭",
        false,
        true,
        "",
        ""
      ],
      "widgets_values_named": {
        "随机种子": 20261230,
        "每次重随机": false,
        "角色": "laevatain_(arknights)",
        "母题": "k2d9_roofwind",
        "画幅": "9:16",
        "服装": "自动（跟随母题）",
        "单品": "",
        "覆盖提示词": "",
        "画面英文文字": "",
        "画面不显示英文": false,
        "画面文字模式": "全部替换",
        "角色随机池": "关闭",
        "角色随机作品": "",
        "场景随机池": "关闭",
        "LORA服装触发词": false,
        "锁定发色": true,
        "⚙ 打开设置面板": "",
        "k2ed-sum": ""
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 32,
      "type": "VAEDecode",
      "pos": [1431.9455906650098, 24.565740045077654],
      "size": [195.56473829201104, 54.462559479089265],
      "flags": {},
      "order": 22,
      "mode": 0,
      "properties": { "Node name for S&R": "VAEDecode" },
      "inputs": [
        { "localized_name": "Latent", "name": "samples", "type": "LATENT", "link": 58 },
        { "localized_name": "vae", "name": "vae", "type": "VAE", "link": 39 }
      ],
      "outputs": [{ "localized_name": "图像", "name": "IMAGE", "type": "IMAGE", "links": [52] }],
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 34,
      "type": "LoraLoaderModelOnly",
      "pos": [-17.399198597545976, 664.4084875805399],
      "size": [380, 82],
      "flags": {},
      "order": 7,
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
      "outputs": [{ "localized_name": "模型", "name": "MODEL", "type": "MODEL", "links": [51] }],
      "title": "LoRA · HermitST_ALGirls_SixCast.safetensors · 0.6",
      "widgets_values": ["Krea2__mavuikaKrea2_v1.safetensors", 0.7],
      "widgets_values_named": {
        "lora_name": "Krea2__mavuikaKrea2_v1.safetensors",
        "strength_model": 0.7
      },
      "color": "#432",
      "bgcolor": "#653"
    },
    {
      "id": 37,
      "type": "ConditioningZeroOut",
      "pos": [1159.3931562499988, -158],
      "size": [140, 26],
      "flags": {},
      "order": 16,
      "mode": 0,
      "properties": { "Node name for S&R": "ConditioningZeroOut" },
      "inputs": [
        { "localized_name": "条件", "name": "conditioning", "type": "CONDITIONING", "link": 44 }
      ],
      "outputs": [
        {
          "localized_name": "条件",
          "name": "CONDITIONING",
          "type": "CONDITIONING",
          "links": [46, 55]
        }
      ]
    },
    {
      "id": 39,
      "type": "PreviewImage",
      "pos": [1431.9455906650098, 139.5940395692446],
      "size": [360, 326],
      "flags": {},
      "order": 24,
      "mode": 0,
      "properties": { "Node name for S&R": "PreviewImage" },
      "inputs": [{ "localized_name": "图像", "name": "images", "type": "IMAGE", "link": 52 }],
      "outputs": [{ "localized_name": "images", "name": "images", "type": "IMAGE", "links": null }],
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 40,
      "type": "KSampler",
      "pos": [1439.0064374999988, -298],
      "size": [333.339453125, 262],
      "flags": {},
      "order": 20,
      "mode": 0,
      "properties": { "Node name for S&R": "KSampler" },
      "inputs": [
        { "localized_name": "模型", "name": "model", "type": "MODEL", "link": 53 },
        {
          "localized_name": "种子",
          "name": "seed",
          "type": "INT",
          "widget": { "name": "seed" },
          "link": 60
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
        { "localized_name": "正面条件", "name": "positive", "type": "CONDITIONING", "link": 54 },
        { "localized_name": "负面条件", "name": "negative", "type": "CONDITIONING", "link": 55 },
        { "localized_name": "Latent图像", "name": "latent_image", "type": "LATENT", "link": 56 },
        {
          "localized_name": "降噪",
          "name": "denoise",
          "type": "FLOAT",
          "widget": { "name": "denoise" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "Latent", "name": "LATENT", "type": "LATENT", "links": [57, 58] }
      ],
      "title": "Krea2 官方采样：euler / simple / 8 步 / CFG 1",
      "widgets_values": [20261230, "fixed", 8, 1, "euler", "simple", 1],
      "widgets_values_named": {
        "seed": 20261230,
        "control_after_generate": "fixed",
        "steps": 8,
        "cfg": 1,
        "sampler_name": "euler",
        "scheduler": "simple",
        "denoise": 1
      },
      "color": "#223",
      "bgcolor": "#335"
    },
    {
      "id": 41,
      "type": "PrimitiveInt",
      "pos": [-379.8509892311523, -502.9327022050236],
      "size": [270, 82],
      "flags": {},
      "order": 6,
      "mode": 0,
      "properties": { "Node name for S&R": "PrimitiveInt" },
      "inputs": [
        {
          "localized_name": "数值",
          "name": "value",
          "type": "INT",
          "widget": { "name": "value" },
          "link": null
        }
      ],
      "outputs": [
        { "localized_name": "整数", "name": "INT", "type": "INT", "links": [59, 60, 61] }
      ],
      "widgets_values": [20261231, "fixed"],
      "widgets_values_named": { "value": 20261231, "control_after_generate": "fixed" }
    }
  ],
  "links": [
    [3, 12, 0, 13, 0, "STRING"],
    [9, 16, 0, 17, 0, "INT"],
    [10, 16, 1, 17, 1, "INT"],
    [13, 5, 0, 19, 1, "VAE"],
    [14, 19, 0, 20, 0, "IMAGE"],
    [15, 19, 0, 21, 0, "IMAGE"],
    [17, 6, 0, 7, 0, "MODEL"],
    [18, 7, 0, 8, 0, "MODEL"],
    [19, 8, 0, 9, 0, "MODEL"],
    [20, 9, 0, 10, 0, "MODEL"],
    [21, 10, 0, 11, 0, "MODEL"],
    [5, 4, 0, 14, 1, "CLIP"],
    [4, 13, 0, 14, 0, "STRING"],
    [27, 24, 0, 19, 0, "LATENT"],
    [25, 14, 0, 24, 7, "CONDITIONING"],
    [23, 23, 0, 24, 9, "LATENT"],
    [35, 29, 0, 13, 1, "STRING"],
    [36, 29, 1, 2, 0, "STRING"],
    [39, 5, 0, 32, 1, "VAE"],
    [44, 14, 0, 37, 0, "CONDITIONING"],
    [46, 37, 0, 24, 8, "CONDITIONING"],
    [49, 11, 0, 24, 0, "MODEL"],
    [50, 3, 0, 34, 0, "MODEL"],
    [51, 34, 0, 6, 0, "MODEL"],
    [52, 32, 0, 39, 0, "IMAGE"],
    [53, 11, 0, 40, 0, "MODEL"],
    [54, 14, 0, 40, 6, "CONDITIONING"],
    [55, 37, 0, 40, 7, "CONDITIONING"],
    [56, 17, 0, 40, 8, "LATENT"],
    [57, 40, 0, 23, 0, "LATENT"],
    [58, 40, 0, 32, 0, "LATENT"],
    [59, 41, 0, 29, 0, "INT"],
    [60, 41, 0, 40, 1, "INT"],
    [61, 41, 0, 24, 2, "INT"]
  ],
  "groups": [
    {
      "id": 1,
      "title": "白垩光标准档（6 LoRA）→ Krea2",
      "bounding": [-31.13767516004578, -368, 2996.4767949517122, 1399.131480090155],
      "color": "#b08a3f",
      "flags": {}
    }
  ],
  "config": {},
  "extra": {
    "ds": { "scale": 0.8784600000000048, "offset": [-221.22105540579378, 628.3741338012259] }
  },
  "version": 0.4
}
```
