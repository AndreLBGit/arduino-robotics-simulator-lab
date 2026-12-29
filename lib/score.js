/** The result of a robot challenge as text. The unit is "%" or "s". */
export const scoreText = (unit, score) => (unit === '%' ? `${Math.floor(score)} %` : `${score.toFixed(1)} s`);
