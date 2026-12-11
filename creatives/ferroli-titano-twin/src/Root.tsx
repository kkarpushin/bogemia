import React from 'react';
import {Composition} from 'remotion';
import {FerroliAd, TOTAL_FRAMES} from './FerroliAd';

export const RemotionRoot: React.FC = () => {
	return (
		<Composition
			id="FerroliAd"
			component={FerroliAd}
			durationInFrames={TOTAL_FRAMES}
			fps={30}
			width={1080}
			height={1920}
		/>
	);
};
