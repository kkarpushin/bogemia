import React from 'react';
import {
	AbsoluteFill,
	Audio,
	Img,
	OffthreadVideo,
	Sequence,
	interpolate,
	random,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {loadFont as loadUnbounded} from '@remotion/google-fonts/Unbounded';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';

const {fontFamily: HEAD} = loadUnbounded('normal', {
	weights: ['600', '800'],
	subsets: ['cyrillic', 'latin'],
});
const {fontFamily: BODY} = loadManrope('normal', {
	weights: ['600', '700', '800'],
	subsets: ['cyrillic', 'latin'],
});

const ORANGE = '#FF7A1A';
const ICE = '#8FDcFF';

// ---------- Timeline (30 fps) ----------
const S1 = {from: 0, dur: 96}; // hook: cold water
const S2 = {from: 96, dur: 90}; // product reveal
const S3 = {from: 186, dur: 105}; // family, warm bath
const S4 = {from: 291, dur: 105}; // power back, app
const S5 = {from: 396, dur: 124}; // offer + CTA
export const TOTAL_FRAMES = S5.from + S5.dur;
const CUTS = [S2.from, S3.from, S4.from, S5.from];
const MUSIC_OFFSET = 36; // music "opens up" exactly on the product reveal

// ---------- Building blocks ----------
const KLine: React.FC<{
	text: string;
	delay: number;
	size: number;
	color?: string;
	box?: string;
	boxText?: string;
	font?: string;
	weight?: number;
}> = ({text, delay, size, color = '#fff', box, boxText = '#111', font = HEAD, weight = 800}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const words = text.split(' ');
	const boxP = box
		? spring({frame: frame - delay + 2, fps, config: {damping: 200}, durationInFrames: 10})
		: 0;
	return (
		<div
			style={{
				position: 'relative',
				display: 'inline-block',
				padding: box ? `${size * 0.08}px ${size * 0.28}px ${size * 0.14}px` : 0,
				margin: '6px 0',
			}}
		>
			{box ? (
				<div
					style={{
						position: 'absolute',
						inset: 0,
						background: box,
						borderRadius: size * 0.18,
						transform: `scaleX(${boxP}) rotate(-1.2deg)`,
						transformOrigin: 'left center',
						boxShadow: '0 10px 40px rgba(0,0,0,0.35)',
					}}
				/>
			) : null}
			<span
				style={{
					position: 'relative',
					fontFamily: font,
					fontWeight: weight,
					fontSize: size,
					lineHeight: 1.1,
					color: box ? boxText : color,
					letterSpacing: -0.5,
					textShadow: box ? 'none' : '0 4px 28px rgba(0,0,0,0.65)',
					whiteSpace: 'nowrap',
				}}
			>
				{words.map((w, i) => {
					const p = spring({
						frame: frame - delay - i * 3,
						fps,
						config: {damping: 13, stiffness: 210, mass: 0.6},
					});
					return (
						<span
							key={i}
							style={{
								display: 'inline-block',
								marginRight: i < words.length - 1 ? size * 0.3 : 0,
								opacity: interpolate(p, [0, 0.35], [0, 1], {extrapolateRight: 'clamp'}),
								transform: `translateY(${interpolate(p, [0, 1], [size * 0.7, 0])}px) scale(${interpolate(p, [0, 1], [0.8, 1])})`,
								filter: `blur(${interpolate(p, [0, 1], [14, 0])}px)`,
							}}
						>
							{w}
						</span>
					);
				})}
			</span>
		</div>
	);
};

const Chip: React.FC<{text: string; delay: number; size?: number; bg?: string; color?: string}> = ({
	text,
	delay,
	size = 34,
	bg = 'rgba(255,255,255,0.14)',
	color = '#fff',
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 11, stiffness: 220, mass: 0.6}});
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: 12,
				padding: `${size * 0.4}px ${size * 0.8}px`,
				borderRadius: 999,
				background: bg,
				border: '1.5px solid rgba(255,255,255,0.28)',
				backdropFilter: 'blur(14px)',
				color,
				fontFamily: BODY,
				fontWeight: 800,
				fontSize: size,
				opacity: interpolate(p, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
				transform: `scale(${interpolate(p, [0, 1], [0.4, 1])})`,
				whiteSpace: 'nowrap',
			}}
		>
			{text}
		</div>
	);
};

// Scene entrance: zoom punch + motion blur
const Punch: React.FC<{children: React.ReactNode}> = ({children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame, fps, config: {damping: 20, stiffness: 170}});
	return (
		<AbsoluteFill
			style={{
				transform: `scale(${interpolate(p, [0, 1], [1.2, 1])})`,
				filter: `blur(${interpolate(frame, [0, 6], [12, 0], {extrapolateRight: 'clamp'})}px)`,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

const Flash: React.FC<{color?: string}> = ({color = '#fff'}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill
			style={{
				background: color,
				opacity: interpolate(frame, [0, 8], [0.85, 0], {extrapolateRight: 'clamp'}),
			}}
		/>
	);
};

const Clip: React.FC<{
	src: string;
	dur: number;
	trimBefore?: number;
	rate?: number;
	zoom?: [number, number];
	grade?: string;
}> = ({src, dur, trimBefore = 0, rate = 1, zoom = [1, 1.08], grade}) => {
	const frame = useCurrentFrame();
	const s = interpolate(frame, [0, dur], zoom);
	return (
		<AbsoluteFill style={{transform: `scale(${s})`}}>
			<OffthreadVideo
				src={staticFile(src)}
				muted
				trimBefore={trimBefore}
				playbackRate={rate}
				style={{width: '100%', height: '100%', objectFit: 'cover', filter: grade}}
			/>
		</AbsoluteFill>
	);
};

const Shade: React.FC<{from: 'top' | 'bottom'; strength?: number; size?: number}> = ({
	from,
	strength = 0.75,
	size = 55,
}) => (
	<AbsoluteFill
		style={{
			background: `linear-gradient(to ${from === 'top' ? 'bottom' : 'top'}, rgba(0,0,0,${strength}) 0%, rgba(0,0,0,0) ${size}%)`,
		}}
	/>
);

const Sweep: React.FC<{start: number; length?: number; angle?: number; strength?: number}> = ({
	start,
	length = 30,
	angle = 105,
	strength = 0.55,
}) => {
	const frame = useCurrentFrame();
	const x = interpolate(frame, [start, start + length], [-130, 130], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return (
		<AbsoluteFill
			style={{
				background: `linear-gradient(${angle}deg, transparent 38%, rgba(255,255,255,${strength}) 50%, transparent 62%)`,
				transform: `translateX(${x}%)`,
				mixBlendMode: 'screen',
			}}
		/>
	);
};

const BrandBg: React.FC<{glowY?: number}> = ({glowY = 45}) => {
	const frame = useCurrentFrame();
	const glow = 0.5 + 0.12 * Math.sin(frame / 7);
	return (
		<AbsoluteFill
			style={{
				background: `radial-gradient(circle at 50% ${glowY}%, rgba(255,122,26,${glow}) 0%, rgba(120,50,10,0.35) 28%, rgba(0,0,0,0) 60%), radial-gradient(circle at 50% 50%, #2a1810 0%, #120905 60%, #050302 100%)`,
			}}
		>
			{new Array(26).fill(0).map((_, i) => {
				const x = random(`px${i}`) * 1080;
				const size = 6 + random(`ps${i}`) * 22;
				const speed = 1.2 + random(`pv${i}`) * 2.6;
				const y = 1980 - ((random(`py${i}`) * 2000 + frame * speed) % 2100);
				const o = 0.15 + random(`po${i}`) * 0.45;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x + Math.sin((frame + i * 20) / 25) * 30,
							top: y,
							width: size,
							height: size,
							borderRadius: 999,
							background: 'rgba(255,190,130,1)',
							opacity: o,
							filter: `blur(${size / 3}px)`,
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};

// ---------- Scenes ----------
const SceneHook: React.FC = () => {
	const frame = useCurrentFrame();
	// camera shake on the shock moment
	const shakeAmt = interpolate(frame, [4, 10, 30], [0, 14, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const sx = (random(`x${frame}`) - 0.5) * 2 * shakeAmt;
	const sy = (random(`y${frame}`) - 0.5) * 2 * shakeAmt;
	const frost = interpolate(frame, [0, 40], [0.35, 0.18], {extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<AbsoluteFill style={{transform: `translate(${sx}px, ${sy}px)`}}>
				<Clip
					src="hook.mp4"
					dur={S1.dur}
					trimBefore={30}
					rate={1.1}
					zoom={[1.06, 1.14]}
					grade="saturate(0.8) contrast(1.05) brightness(0.97)"
				/>
				<AbsoluteFill style={{background: 'rgba(70,150,255,1)', opacity: frost, mixBlendMode: 'soft-light'}} />
				{/* icy vignette */}
				<AbsoluteFill
					style={{
						background:
							'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(20,60,110,0.55) 100%)',
					}}
				/>
			</AbsoluteFill>
			<Shade from="bottom" strength={0.8} size={50} />
			<AbsoluteFill
				style={{
					justifyContent: 'flex-end',
					alignItems: 'center',
					paddingBottom: 360,
					textAlign: 'center',
				}}
			>
				<div style={{marginBottom: 26}}>
					<Chip text="❄️ планові відключення ГВП" delay={2} size={32} bg="rgba(20,70,120,0.55)" />
				</div>
				<KLine text="ЗНОВУ ВИМКНУЛИ" delay={6} size={78} />
				<KLine text="ГАРЯЧУ ВОДУ?" delay={14} size={84} box={ICE} boxText="#062538" />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const SceneProduct: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const cardP = spring({frame: frame - 2, fps, config: {damping: 14, stiffness: 120}});
	return (
		<AbsoluteFill style={{backgroundColor: '#0b0705'}}>
			<BrandBg glowY={46} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 230, textAlign: 'center'}}>
				<div
					style={{
						fontFamily: BODY,
						fontWeight: 800,
						fontSize: 34,
						letterSpacing: 8,
						color: ORANGE,
						opacity: interpolate(frame, [2, 10], [0, 1], {extrapolateRight: 'clamp'}),
					}}
				>
					РІШЕННЯ
				</div>
				<KLine text="Ferroli Titano Twin" delay={6} size={64} />
				<div
					style={{
						position: 'relative',
						marginTop: 34,
						width: 800,
						height: 800,
						borderRadius: 40,
						overflow: 'hidden',
						boxShadow: '0 40px 120px rgba(0,0,0,0.7), 0 0 0 2px rgba(255,255,255,0.12)',
						opacity: interpolate(cardP, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
						transform: `translateY(${interpolate(cardP, [0, 1], [180, 0])}px) scale(${interpolate(frame, [0, S2.dur], [0.96, 1.02])})`,
					}}
				>
					<Img
						src={staticFile('gallery-front.png')}
						style={{width: '100%', height: '100%', objectFit: 'cover'}}
					/>
					<Sweep start={14} length={26} />
				</div>
				<div
					style={{
						marginTop: 40,
						width: 980,
						display: 'flex',
						flexWrap: 'wrap',
						justifyContent: 'center',
						gap: 16,
					}}
				>
					<Chip text="Плоский корпус від 24,8 см" delay={26} />
					<Chip text="30–100 л" delay={33} />
					<Chip text="40–80 °C · ECO" delay={40} />
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const TempBadge: React.FC<{delay: number}> = ({delay}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 12, stiffness: 200}});
	const t = Math.round(
		interpolate(frame, [delay + 4, delay + 40], [14, 60], {
			extrapolateLeft: 'clamp',
			extrapolateRight: 'clamp',
		}),
	);
	const warm = interpolate(t, [14, 60], [0, 1]);
	const r = Math.round(interpolate(warm, [0, 1], [70, 255]));
	const g = Math.round(interpolate(warm, [0, 1], [160, 122]));
	const b = Math.round(interpolate(warm, [0, 1], [255, 26]));
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: 14,
				padding: '16px 30px',
				borderRadius: 999,
				background: 'rgba(0,0,0,0.45)',
				border: `2px solid rgb(${r},${g},${b})`,
				boxShadow: `0 0 40px rgba(${r},${g},${b},0.55)`,
				backdropFilter: 'blur(12px)',
				fontFamily: HEAD,
				fontWeight: 800,
				fontSize: 56,
				color: '#fff',
				opacity: interpolate(p, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
				transform: `scale(${interpolate(p, [0, 1], [0.5, 1])})`,
			}}
		>
			<span style={{color: `rgb(${r},${g},${b})`}}>🌡</span>
			{t} °C
		</div>
	);
};

const SceneFamily: React.FC = () => {
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<Clip src="family.mp4" dur={S3.dur} trimBefore={12} zoom={[1.0, 1.07]} grade="saturate(1.08) contrast(1.03)" />
			<AbsoluteFill style={{background: 'rgba(255,150,60,1)', opacity: 0.08, mixBlendMode: 'soft-light'}} />
			<Shade from="bottom" strength={0.82} size={45} />
			<AbsoluteFill style={{alignItems: 'flex-end', paddingTop: 260, paddingRight: 50}}>
				<TempBadge delay={10} />
			</AbsoluteFill>
			<AbsoluteFill
				style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 360, textAlign: 'center'}}
			>
				<KLine text="СВОЯ ГАРЯЧА ВОДА" delay={6} size={68} />
				<KLine text="для сім’ї до 4 осіб" delay={16} size={64} box={ORANGE} boxText="#fff" />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const Toast: React.FC<{delay: number}> = ({delay}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 15, stiffness: 180}});
	return (
		<div
			style={{
				width: 560,
				padding: '22px 26px',
				borderRadius: 34,
				background: 'rgba(250,250,250,0.88)',
				backdropFilter: 'blur(20px)',
				boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
				display: 'flex',
				gap: 18,
				alignItems: 'center',
				transform: `translateY(${interpolate(p, [0, 1], [-320, 0])}px)`,
				opacity: interpolate(p, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
			}}
		>
			<div
				style={{
					width: 74,
					height: 74,
					flexShrink: 0,
					borderRadius: 18,
					background: `linear-gradient(135deg, ${ORANGE}, #ff4d00)`,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					color: '#fff',
					fontFamily: HEAD,
					fontWeight: 800,
					fontSize: 40,
				}}
			>
				e
			</div>
			<div style={{fontFamily: BODY, color: '#111', lineHeight: 1.2}}>
				<div style={{fontWeight: 800, fontSize: 26, opacity: 0.6}}>EGEA Smart · зараз</div>
				<div style={{fontWeight: 800, fontSize: 30}}>Світло є ✅ Нагрів триває</div>
				<div style={{fontWeight: 700, fontSize: 27, opacity: 0.75}}>Температура: 60 °C</div>
			</div>
		</div>
	);
};

const SceneKitchen: React.FC = () => {
	const frame = useCurrentFrame();
	// blackout -> flicker -> lights on
	const dark = interpolate(frame, [0, 6, 7, 9, 10, 12, 13, 18], [0.9, 0.9, 0.35, 0.8, 0.2, 0.6, 0.1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<Clip src="kitchen.mp4" dur={S4.dur} trimBefore={0} zoom={[1.0, 1.07]} grade="saturate(1.05)" />
			<Shade from="bottom" strength={0.82} size={45} />
			<AbsoluteFill style={{background: '#000', opacity: dark}} />
			<AbsoluteFill style={{paddingTop: 250, paddingLeft: 40}}>
				<Toast delay={26} />
			</AbsoluteFill>
			<AbsoluteFill
				style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 340, textAlign: 'center'}}
			>
				<KLine text="ДАЛИ СВІТЛО —" delay={16} size={68} />
				<KLine text="бойлер гріє далі сам" delay={24} size={60} box={ORANGE} boxText="#fff" />
				<div
					style={{
						marginTop: 18,
						fontFamily: BODY,
						fontWeight: 700,
						fontSize: 34,
						color: '#fff',
						textShadow: '0 3px 16px rgba(0,0,0,0.7)',
						opacity: interpolate(frame, [40, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
					}}
				>
					Налаштування зберігаються · керування з телефона
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const CheckRow: React.FC<{text: string; delay: number}> = ({text, delay}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 14, stiffness: 200}});
	return (
		<div
			style={{
				display: 'flex',
				alignItems: 'center',
				gap: 18,
				fontFamily: BODY,
				fontWeight: 800,
				fontSize: 38,
				color: '#fff',
				opacity: interpolate(p, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
				transform: `translateX(${interpolate(p, [0, 1], [-120, 0])}px)`,
			}}
		>
			<div
				style={{
					width: 48,
					height: 48,
					borderRadius: 999,
					background: ORANGE,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					fontSize: 30,
					flexShrink: 0,
				}}
			>
				✓
			</div>
			{text}
		</div>
	);
};

const SceneOffer: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const cardP = spring({frame, fps, config: {damping: 14, stiffness: 120}});
	const priceP = spring({frame: frame - 10, fps, config: {damping: 9, stiffness: 180, mass: 0.7}});
	const ctaP = spring({frame: frame - 48, fps, config: {damping: 10, stiffness: 160}});
	const pulse = frame > 60 ? 1 + 0.045 * Math.sin((frame - 60) / 4) : 1;
	const float = Math.sin(frame / 18) * 8;
	return (
		<AbsoluteFill style={{backgroundColor: '#0b0705'}}>
			<BrandBg glowY={26} />
			<AbsoluteFill style={{alignItems: 'center', paddingTop: 230, textAlign: 'center'}}>
				<div
					style={{
						position: 'relative',
						width: 500,
						height: 500,
						borderRadius: 36,
						overflow: 'hidden',
						boxShadow: '0 30px 90px rgba(0,0,0,0.7), 0 0 0 2px rgba(255,255,255,0.14)',
						opacity: interpolate(cardP, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
						transform: `translateY(${interpolate(cardP, [0, 1], [-140, 0]) + float}px)`,
					}}
				>
					<Img src={staticFile('gallery-front.png')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
					<Sweep start={20} length={24} />
				</div>
				<div
					style={{
						marginTop: 34,
						fontFamily: BODY,
						fontWeight: 800,
						fontSize: 30,
						letterSpacing: 6,
						color: ORANGE,
					}}
				>
					FERROLI TITANO TWIN
				</div>
				<div
					style={{
						display: 'flex',
						alignItems: 'baseline',
						gap: 18,
						color: '#fff',
						transform: `scale(${interpolate(priceP, [0, 1], [0.3, 1])})`,
						opacity: interpolate(priceP, [0, 0.2], [0, 1], {extrapolateRight: 'clamp'}),
					}}
				>
					<span style={{fontFamily: BODY, fontWeight: 800, fontSize: 46}}>від</span>
					<span style={{fontFamily: HEAD, fontWeight: 800, fontSize: 120, letterSpacing: -2}}>10 192</span>
					<span style={{fontFamily: BODY, fontWeight: 800, fontSize: 46}}>грн</span>
				</div>
				<div style={{marginTop: 26, display: 'flex', flexDirection: 'column', gap: 22, alignItems: 'flex-start'}}>
					<CheckRow text="Безкоштовна доставка по Україні*" delay={22} />
					<CheckRow text="Офіційна гарантія 2 роки" delay={29} />
					<CheckRow text="30 · 50 · 80 · 100 л — на складі" delay={36} />
				</div>
				<div
					style={{
						position: 'relative',
						marginTop: 44,
						padding: '30px 56px',
						borderRadius: 999,
						overflow: 'hidden',
						background: `linear-gradient(135deg, ${ORANGE}, #ff4d00)`,
						boxShadow: '0 20px 60px rgba(255,90,0,0.55)',
						fontFamily: HEAD,
						fontWeight: 800,
						fontSize: 40,
						color: '#fff',
						opacity: interpolate(ctaP, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
						transform: `scale(${interpolate(ctaP, [0, 1], [0.4, 1]) * pulse})`,
					}}
				>
					ПІДІБРАТИ ЗА 45 СЕК →
					<Sweep start={64} length={20} strength={0.6} />
					<Sweep start={96} length={20} strength={0.6} />
				</div>
				<div
					style={{
						marginTop: 26,
						fontFamily: BODY,
						fontWeight: 600,
						fontSize: 23,
						maxWidth: 900,
						lineHeight: 1.35,
						color: 'rgba(255,255,255,0.7)',
						opacity: interpolate(frame, [50, 60], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
					}}
				>
					*при замовленні протягом 5 днів від дня консультації · Bogemia — офіційний постачальник
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// ---------- Sound design ----------
const SFX: React.FC<{at: number; file: string; volume?: number}> = ({at, file, volume = 1}) => (
	<Sequence from={Math.max(0, at)} layout="none">
		<Audio src={staticFile(`sfx/${file}.wav`)} volume={volume} />
	</Sequence>
);

const Soundtrack: React.FC = () => {
	const musicLen = TOTAL_FRAMES - MUSIC_OFFSET;
	return (
		<>
			<Sequence from={MUSIC_OFFSET} layout="none">
				<Audio
					src={staticFile('music.m4a')}
					volume={(f) =>
						interpolate(f, [0, 12, musicLen - 36, musicLen], [0, 0.75, 0.75, 0], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						})
					}
				/>
			</Sequence>
			{/* hook: icy shower */}
			<Sequence from={0} durationInFrames={S1.dur} layout="none">
				<Audio
					src={staticFile('sfx/shower.wav')}
					volume={(f) => interpolate(f, [0, 70, 92], [1, 1, 0], {extrapolateRight: 'clamp'})}
				/>
			</Sequence>
			{/* startled gasp + "brrr" (skip the 0.4s of silence at the head of the file) */}
			<Sequence from={S1.from + 4} durationInFrames={S1.dur - 4} layout="none">
				<Audio src={staticFile('sfx/gasp.wav')} trimBefore={12} volume={0.9} />
			</Sequence>
			<SFX at={S1.from + 2} file="pop" volume={0.7} />
			<SFX at={S1.from + 14} file="pop" volume={0.8} />
			{/* whooshes peak ~0.7s after start -> lead each cut by 21 frames */}
			{CUTS.map((c) => (
				<SFX key={c} at={c - 21} file="whoosh" volume={0.9} />
			))}
			{/* product reveal */}
			<SFX at={S2.from} file="impact" volume={0.55} />
			<SFX at={S2.from + 26} file="pop" volume={0.7} />
			<SFX at={S2.from + 33} file="pop" volume={0.7} />
			<SFX at={S2.from + 40} file="pop" volume={0.7} />
			{/* family */}
			<SFX at={S3.from + 16} file="pop" volume={0.6} />
			{/* kitchen: lights back on + app notification */}
			<SFX at={S4.from + 3} file="click" volume={1} />
			<SFX at={S4.from + 26} file="ding" volume={0.45} />
			{/* offer */}
			<SFX at={S5.from} file="impact" volume={0.45} />
			<SFX at={S5.from + 22} file="pop" volume={0.6} />
			<SFX at={S5.from + 29} file="pop" volume={0.6} />
			<SFX at={S5.from + 36} file="pop" volume={0.6} />
			<SFX at={S5.from + 48} file="ding" volume={0.35} />
		</>
	);
};

// ---------- Main ----------
export const FerroliAd: React.FC = () => {
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<Sequence from={S1.from} durationInFrames={S1.dur}>
				<SceneHook />
			</Sequence>
			<Sequence from={S2.from} durationInFrames={S2.dur}>
				<Punch>
					<SceneProduct />
				</Punch>
				<Flash />
			</Sequence>
			<Sequence from={S3.from} durationInFrames={S3.dur}>
				<Punch>
					<SceneFamily />
				</Punch>
				<Flash color="#FFE2C4" />
			</Sequence>
			<Sequence from={S4.from} durationInFrames={S4.dur}>
				<Punch>
					<SceneKitchen />
				</Punch>
			</Sequence>
			<Sequence from={S5.from} durationInFrames={S5.dur}>
				<Punch>
					<SceneOffer />
				</Punch>
				<Flash />
			</Sequence>
			<Soundtrack />
		</AbsoluteFill>
	);
};
