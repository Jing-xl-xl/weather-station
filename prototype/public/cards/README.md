# 卡图资源目录

这里是网页实际加载的 160 张卡图，派生自 `../../../cards/final/` 的母版。

完整命名、编号、导出与画质规范见：

```txt
../../../docs/card-deck-spec.md
```

## 数量

```txt
全图：160 张
缩略图：160 张
当前总量：约 109MB
```

## 全图

```txt
public/cards/{scene}/{weather}/{phase}.webp
1024 × 1365
```

示例：

```txt
public/cards/cloud/classic/dawn.webp
public/cards/cloud/storm/night.webp
public/cards/cliff/classic/dusk.webp
```

## 缩略图

```txt
public/cards/thumbs/{scene}/{weather}/{phase}.webp
512 × 683
```

## 代码与正式名

| 网页代码 | 正式名 |
|---|---|
| `classic` | 晴 |
| `cloudy` | 多云 |
| `overcast` | 阴 |
| `fog` | 雾 |
| `rain` | 雨 |
| `snow` | 雪 |
| `wind` | 风 |
| `storm` | 暴风雨 |

时间代码：

| 代码 | 正式名 |
|---|---|
| `dawn` | 晨 |
| `day` | 日 |
| `dusk` | 暮 |
| `night` | 夜 |

`classic` 是“晴”的历史代码名，不是另一种天气。
`storm` 的正式中文名是“暴风雨”，不是“雷雨”。

## 画质

当前规格按“人眼不粗糙”优先：

```txt
全图：1024×1365，WebP q90–92，sharp_yuv
缩略：512×683，WebP q86–88，sharp_yuv
```

不要：

- 把全图降到 700×933；
- 用缩略图代替全图；
- 用低质量 AVIF 直接替换；
- 对金色线稿和中文小字做激进压缩。

## 修改规则

1. 先改 `cards/final` 母版；
2. 重新导出全图 WebP；
3. 重新导出缩略图；
4. 升级 `public/sw.js` 缓存版本；
5. 不要直接编辑此目录的 WebP。

卡图更新后如果不升级缓存版本，用户可能继续看到旧编号、旧名称。
