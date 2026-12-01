import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { FormField, FormGroup } from '@/components/ui/form'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AccordionGallery } from '@/components/reactbits/AccordionGallery'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { ChromaGrid } from '@/components/reactbits/ChromaGrid'
import { FadeContent } from '@/components/reactbits/FadeContent'
import { FlexCarousel } from '@/components/reactbits/FlexCarousel'
import { GooeyNavIndicator } from '@/components/reactbits/GooeyNavIndicator'
import { NumberTicker } from '@/components/reactbits/NumberTicker'
import { ProfileCard } from '@/components/reactbits/ProfileCard'
import { ReflectiveCard } from '@/components/reactbits/ReflectiveCard'
import { RefineFrame, type RefineFrameStatus } from '@/components/reactbits/RefineFrame'
import { SpecularButton } from '@/components/reactbits/SpecularButton'
import { TextReveal } from '@/components/reactbits/TextReveal'
import { cn } from '@/lib/utils'
import '@/styles/ui-kit.css'

/** 组件库接入验收页：集中展示 shadcn/ui 与 React Bits 的已接入能力，不参与首页/详情页 DOM 护栏。 */
export default function UiKitView() {
  const [tab, setTab] = useState('a')
  const [checked, setChecked] = useState(true)
  const [region, setRegion] = useState('east')
  const [name, setName] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [gooIndex, setGooIndex] = useState(0)
  const [refineStatus, setRefineStatus] = useState<RefineFrameStatus>('queued')
  useEffect(() => {
    const seq: RefineFrameStatus[] = ['queued', 'generating', 'refining', 'complete']
    let i = 0
    const id = window.setInterval(() => { i = (i + 1) % seq.length; setRefineStatus(seq[i]!) }, 1400)
    return () => window.clearInterval(id)
  }, [])
  const gooLabels = ['全部', '进藏', '冬游西藏']
  const gooItems = ['全部', '进藏', '冬游西藏'].map((label, index) => ({
    src: ['/assets/img/itinerary/namcha-wide-1280.webp', '/assets/img/itinerary/lixiaolu-valley.webp', '/assets/img/itinerary/xianggela-glacier.webp'][index]!,
    label,
    title: label,
  }))

  const panel = (title: string, note: string, children: React.ReactNode) => (
    <section className="ui-panel" aria-label={title}>
      <header className="ui-panel__head">
        <h2>{title}</h2>
        <p>{note}</p>
      </header>
      <div className="ui-panel__body">{children}</div>
    </section>
  )

  return (
    <div className="ui-kit-page">
      <Link className="ui-kit-back" to="/">← 返回首页</Link>
      <header className="ui-kit-head">
        <p className="ui-kit-eyebrow">COMPONENT LIBRARY</p>
        <TextReveal by="word" staggerMs={45} className="ui-kit-title">组件库接入验收</TextReveal>
        <p className="ui-kit-lede">shadcn/ui 的交互底座 + React Bits 的轻量动效点缀，统一映射到 Trip 设计令牌。</p>
      </header>

      <div className="ui-kit-grid">
        {panel('表单控件', 'Radix + cva，全部映射 --field-* 令牌', (
          <FormGroup>
            <FormField label="姓名" hint="用于报名联络" error={name.length === 1 ? '至少输入 2 个字' : undefined}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  value={name}
                  placeholder="请输入姓名"
                  onChange={event => setName(event.target.value)}
                  className={cn(invalid && 'border-danger')}
                />
              )}
            </FormField>
            <FormField label="备注" hint="选填">
              {({ id, describedBy }) => <Textarea id={id} aria-describedby={describedBy} placeholder="写下你的问题…" />}
            </FormField>
            <div className="ui-row">
              <div className="ui-field-inline">
                <Checkbox id="ui-agree" checked={checked} onCheckedChange={value => setChecked(value === true)} />
                <Label htmlFor="ui-agree">我已阅读出行须知</Label>
              </div>
              <Checkbox id="ui-disabled" disabled />
              <Label htmlFor="ui-disabled" className="opacity-60">禁用态</Label>
            </div>
          </FormGroup>
        ))}

        {panel('选择器', 'Radix Select：键盘导航 / 读屏无障碍', (
          <div className="ui-stack">
            <Label htmlFor="ui-region">目的地</Label>
            <Select value={region} onValueChange={setRegion}>
              <SelectTrigger id="ui-region" aria-label="目的地">
                <SelectValue placeholder="选择区域" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="east">藏东 · 川藏中线</SelectItem>
                <SelectItem value="south">藏南 · 措美</SelectItem>
                <SelectItem value="border">喜马拉雅边境线</SelectItem>
              </SelectContent>
            </Select>
            <p className="ui-hint">当前：{region}</p>
          </div>
        ))}

        {panel('浮层与抽屉', 'Popover / Sheet 用 Radix 原语，遮罩取 --scrim', (
          <div className="ui-row">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">打开 Popover</Button>
              </PopoverTrigger>
              <PopoverContent>
                <p className="text-sm text-ink-2">这是浮层内容，支持键盘 Esc 关闭与焦点回归。</p>
              </PopoverContent>
            </Popover>
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline">打开抽屉</Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetTitle className="text-lg font-semibold">报名信息</SheetTitle>
                <SheetDescription className="text-sm text-ink-3">抽屉内容使用 Trip 纸色卡片与赭红强调。</SheetDescription>
                <div className="mt-4 flex flex-col gap-3">
                  <Input placeholder="联系电话" aria-label="联系电话" />
                  <Button onClick={() => setSheetOpen(false)}>提交</Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        ))}

        {panel('标签页与手风琴', 'Tabs 沿用项目原语；Accordion 由 Radix 驱动', (
          <div className="ui-stack">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="ui-tabs-list">
                <TabsTrigger value="a" className="ui-tab">A 线</TabsTrigger>
                <TabsTrigger value="b" className="ui-tab">B 线</TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="ui-hint">当前走法：{tab === 'a' ? 'A 线' : 'B 线'}</p>
            <Accordion type="single" collapsible defaultValue="q1">
              <AccordionItem value="q1">
                <AccordionTrigger>费用包含什么？</AccordionTrigger>
                <AccordionContent>住宿、用车、门票与领队服务，详见行程页费用说明。</AccordionContent>
              </AccordionItem>
              <AccordionItem value="q2">
                <AccordionTrigger>如何报名？</AccordionTrigger>
                <AccordionContent>在详情页选择团期，提交信息后由旅行顾问确认余位。</AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        ))}

        {panel('按钮与徽标', 'cva 变体：default / outline / ghost / glass', (
          <div className="ui-stack">
            <div className="ui-row">
              <Button>主要按钮</Button>
              <Button variant="outline">描边按钮</Button>
              <Button variant="ghost">幽灵按钮</Button>
              <Button variant="glass">玻璃按钮</Button>
            </div>
            <div className="ui-row">
              <Badge variant="outline">描边</Badge>
              <Badge variant="accent">赭红</Badge>
              <Badge variant="champagne">香槟金</Badge>
              <Badge variant="glass">玻璃</Badge>
            </div>
          </div>
        ))}

        {panel('轻量动效', '纯 CSS / rAF，无 three / gsap / motion 依赖', (
          <div className="ui-stack">
            <FadeContent blur durationMs={520}>
              <p className="text-ink-2">FadeContent：淡入 + 轻微模糊，zero-dependency。</p>
            </FadeContent>
            <p className="ui-metric">
              <NumberTicker value={12880} prefix="¥" />
              <span className="ui-hint">NumberTicker：rAF 计数，reduced-motion 直接落终值</span>
            </p>
            <p className="ui-hint">TextReveal：按词错峰入场，打印与减少动效时整段可见。</p>
          </div>
        ))}

        {panel('GooeyNav · 类别切换', '药丸拉丝流向选中项；goo 滤镜，无 WebGL', (
          <div className="ui-gooey-nav" role="tablist" aria-label="类别演示">
            <span className="ui-gooey-nav__track">
              <GooeyNavIndicator
                left={0}
                width={0}
                animated
                style={{ width: '33.333%', transform: `translateX(${gooIndex * 100}%)` }}
              />
            </span>
            {gooLabels.map((label, index) => (
              <button
                type="button"
                role="tab"
                aria-selected={index === gooIndex}
                key={label}
                className={index === gooIndex ? 'is-active' : ''}
                onClick={() => setGooIndex(index)}
              >
                {label}
              </button>
            ))}
          </div>
        ))}

        {panel('ProfileCard · 产品卡', '全息箔 + 轻倾斜，令牌换肤', (
          <ProfileCard
            eyebrow="藏东秘境 · 12 天"
            title="沿着风景，去远方"
            subtitle="雪山、峡谷、无人区，一条真正的路回到成都。"
            footer={<><strong>¥13,880</strong><span>轻徒步</span></>}
          />
        ))}

        {panel('ReflectiveCard · 反光卡', '扫光 + 倾斜，不用摄像头/视频', (
          <ReflectiveCard
            eyebrow="TRIP FIELD GUIDE"
            title="川藏中线"
            subtitle="一张可以带走的路书。"
            fields={[
              { label: '线路', value: '藏东 12 日' },
              { label: '海拔', value: '4,700 m' },
            ]}
          />
        ))}

        {panel('SpecularButton · 高光按钮', '高光跟随鼠标，玻璃质感', (
          <div className="ui-row">
            <SpecularButton>查看景点</SpecularButton>
            <SpecularButton sheen="var(--accent)">咨询行程</SpecularButton>
          </div>
        ))}

        {panel('ChromaGrid · 悬浮显色', '灰度景点图，鼠标聚光恢复颜色', (
          <ChromaGrid items={gooItems.map(item => ({ ...item, subtitle: '真实景点图', accent: 'var(--accent)' }))} columns={3} />
        ))}

        {panel('FlexCarousel · 景点图浏览', '官方 OGL 玻璃透镜弯曲，拖拽 / 滚轮 / 键盘浏览', (
          <div style={{ width: '100%', height: 320, position: 'relative' }}>
            <FlexCarousel items={gooItems.map(item => ({ src: item.src, alt: item.label, title: item.label }))} preset="liquid" intro="rise" cardHeight={0.56} gap={12} radius={12} squeeze={0.2} focusOnClick captureWheel />
          </div>
        ))}

        {panel('AccordionGallery · 手风琴画廊', '悬停/点击/键盘展开真实景点图', (
          <AccordionGallery items={gooItems} height={260} />
        ))}

        {panel('RefineFrame · 图片渐显', '马赛克分级 tween 到清晰；状态 chip + 扫光，无布局跳动', (
          <div className="ui-refine-row">
            <RefineFrame status={refineStatus} width={300} radius={14} stageDuration={130} background="var(--surface)" color="var(--ink)" labels={{ queued: '排队', generating: '生成中', refining: '细化中', complete: '已完成', error: '失败' }}>
              <img src={gooItems[0]!.src} alt="南迦巴瓦峰景点图" />
            </RefineFrame>
            <RefineFrame status="complete" width={300} radius={14} stageDuration={130} background="var(--surface)" color="var(--ink)" labels={{ complete: '已完成' }} sweep={false}>
              <img src={gooItems[1]!.src} alt="利霞路山谷景点图" />
            </RefineFrame>
          </div>
        ))}

        {panel('AnimatedContent · 内容入场', 'GSAP ScrollTrigger 位移淡入 + 子元素错峰；reduced-motion / 打印静态可见', (
          <AnimatedContent trigger="mount" distance={36} duration={0.7} ease="power3.out" stagger={0.12} className="ui-animated-demo">
            <div className="ui-animated-demo__item"><strong>01</strong><span>路径一 · 藏东秘境</span></div>
            <div className="ui-animated-demo__item"><strong>02</strong><span>路径二 · 珠峰南麓</span></div>
            <div className="ui-animated-demo__item"><strong>03</strong><span>路径三 · 喜马拉雅边境线</span></div>
          </AnimatedContent>
        ))}
      </div>
    </div>
  )
}
