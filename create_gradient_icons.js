const fs = require('fs');
const { createCanvas } = require('canvas');

// Create gradient icons in 3 sizes
const sizes = [16, 48, 128];

// Function to generate a gradient icon with light spots
function createGradientIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  
  // Clear canvas with transparent background
  ctx.clearRect(0, 0, size, size);
  
  // Create a smooth gradient background
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#FF9D6C');   // Soft orange
  gradient.addColorStop(0.5, '#FF9D6C'); // Soft orange
  gradient.addColorStop(1, '#B882FF');   // Soft purple
  
  // Fill background
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size/2, size/2, size/2, 0, Math.PI * 2);
  ctx.fill();
  
  // Add light spot in top-left
  const spotSize1 = size * 0.25;
  const spotX1 = size * 0.25;
  const spotY1 = size * 0.25;
  
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(spotX1, spotY1, spotSize1, 0, Math.PI * 2);
  ctx.fill();
  
  // Add light spot in bottom-right
  const spotSize2 = size * 0.2;
  const spotX2 = size * 0.75;
  const spotY2 = size * 0.75;
  
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(spotX2, spotY2, spotSize2, 0, Math.PI * 2);
  ctx.fill();
  
  // Add subtle inner glow
  const innerGlow = ctx.createRadialGradient(
    size/2, size/2, size/4,
    size/2, size/2, size/2
  );
  innerGlow.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
  innerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  
  ctx.fillStyle = innerGlow;
  ctx.beginPath();
  ctx.arc(size/2, size/2, size/2, 0, Math.PI * 2);
  ctx.fill();
  
  return canvas.toBuffer('image/png');
}

// Ensure images directory exists
if (!fs.existsSync('images')) {
  fs.mkdirSync('images');
}

// Generate and save icons
sizes.forEach(size => {
  const iconBuffer = createGradientIcon(size);
  fs.writeFileSync(`images/icon${size}.png`, iconBuffer);
  console.log(`Created icon${size}.png`);
  
  // Also create base64 versions
  const base64Data = iconBuffer.toString('base64');
  fs.writeFileSync(`images/icon${size}.base64`, base64Data);
  console.log(`Created icon${size}.base64`);
});

console.log('All gradient icons created successfully!'); 