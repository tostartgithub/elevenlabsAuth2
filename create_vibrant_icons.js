const fs = require('fs');
const { createCanvas } = require('canvas');

// Create vibrant icons in 3 sizes
const sizes = [16, 48, 128];

// Function to generate a vibrant colorful icon
function createVibrantIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  
  // Clear canvas with transparent background
  ctx.clearRect(0, 0, size, size);
  
  // Create a vibrant rainbow gradient background
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#FF5757');   // Vibrant red
  gradient.addColorStop(0.2, '#FFBD59');  // Vibrant orange
  gradient.addColorStop(0.4, '#FFFF6E');  // Vibrant yellow
  gradient.addColorStop(0.6, '#70FF8F');  // Vibrant green
  gradient.addColorStop(0.8, '#5CE1FF');  // Vibrant blue
  gradient.addColorStop(1, '#CB6DFF');   // Vibrant purple
  
  // Fill background
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size/2, size/2, size/2, 0, Math.PI * 2);
  ctx.fill();
  
  // Add glossy overlay
  const glossGradient = ctx.createLinearGradient(0, 0, 0, size);
  glossGradient.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  glossGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  glossGradient.addColorStop(1, 'rgba(255, 255, 255, 0.2)');
  
  ctx.fillStyle = glossGradient;
  ctx.beginPath();
  ctx.arc(size/2, size/2, size/2, 0, Math.PI * 2);
  ctx.fill();
  
  // Add light spot in top-left
  const spotSize1 = size * 0.2;
  const spotX1 = size * 0.3;
  const spotY1 = size * 0.3;
  
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(spotX1, spotY1, spotSize1, 0, Math.PI * 2);
  ctx.fill();
  
  // Add smaller light spot
  const spotSize2 = size * 0.1;
  const spotX2 = size * 0.15;
  const spotY2 = size * 0.15;
  
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(spotX2, spotY2, spotSize2, 0, Math.PI * 2);
  ctx.fill();
  
  // Add subtle outer glow
  ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
  ctx.shadowBlur = size * 0.1;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  
  ctx.beginPath();
  ctx.arc(size/2, size/2, size/2 - 1, 0, Math.PI * 2);
  ctx.stroke();
  
  // Reset shadow
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  
  return canvas.toBuffer('image/png');
}

// Ensure images directory exists
if (!fs.existsSync('images')) {
  fs.mkdirSync('images');
}

// Generate and save icons
sizes.forEach(size => {
  const iconBuffer = createVibrantIcon(size);
  fs.writeFileSync(`images/icon${size}_vibrant.png`, iconBuffer);
  console.log(`Created icon${size}_vibrant.png`);
  
  // Also create base64 versions
  const base64Data = iconBuffer.toString('base64');
  fs.writeFileSync(`images/icon${size}_vibrant.base64`, base64Data);
  console.log(`Created icon${size}_vibrant.base64`);
});

console.log('All vibrant icons created successfully!'); 