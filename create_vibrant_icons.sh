#!/bin/bash

# Create directory if it doesn't exist
mkdir -p images

# Function to create SVG with vibrant rainbow gradient and effects
create_vibrant_svg() {
  local size=$1
  local half_size=$((size / 2))
  local spot1_size=$((size / 5))
  local spot1_x=$((size * 3 / 10))
  local spot1_y=$((size * 3 / 10))
  local spot2_size=$((size / 10))
  local spot2_x=$((size * 15 / 100))
  local spot2_y=$((size * 15 / 100))
  local blur_size=$((size / 10))

  cat > "images/icon${size}_vibrant.svg" << EOF
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <!-- Rainbow gradient -->
    <linearGradient id="rainbowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FF5757;stop-opacity:1" />
      <stop offset="20%" style="stop-color:#FFBD59;stop-opacity:1" />
      <stop offset="40%" style="stop-color:#FFFF6E;stop-opacity:1" />
      <stop offset="60%" style="stop-color:#70FF8F;stop-opacity:1" />
      <stop offset="80%" style="stop-color:#5CE1FF;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#CB6DFF;stop-opacity:1" />
    </linearGradient>
    
    <!-- Glossy overlay -->
    <linearGradient id="glossGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:rgba(255,255,255,0.7);stop-opacity:1" />
      <stop offset="50%" style="stop-color:rgba(255,255,255,0.1);stop-opacity:1" />
      <stop offset="100%" style="stop-color:rgba(255,255,255,0.2);stop-opacity:1" />
    </linearGradient>
    
    <!-- Outer glow -->
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="${blur_size}" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
  
  <!-- Main circle with rainbow gradient -->
  <circle cx="${half_size}" cy="${half_size}" r="${half_size}" fill="url(#rainbowGrad)" />
  
  <!-- Glossy overlay -->
  <circle cx="${half_size}" cy="${half_size}" r="${half_size}" fill="url(#glossGrad)" />
  
  <!-- Light spots -->
  <circle cx="${spot1_x}" cy="${spot1_y}" r="${spot1_size}" fill="rgba(255,255,255,0.8)" />
  <circle cx="${spot2_x}" cy="${spot2_y}" r="${spot2_size}" fill="rgba(255,255,255,0.9)" />
  
  <!-- Outer glow -->
  <circle cx="${half_size}" cy="${half_size}" r="$((half_size - 1))" stroke="rgba(255,255,255,0.5)" stroke-width="1" fill="none" filter="url(#glow)" />
</svg>
EOF

  echo "Created images/icon${size}_vibrant.svg"
}

# Create SVGs for different sizes
create_vibrant_svg 16
create_vibrant_svg 48
create_vibrant_svg 128

# Check if we have the necessary tools for conversion
if command -v convert &> /dev/null; then
  echo "Converting SVGs to PNGs using ImageMagick..."
  
  # Convert SVGs to PNGs using ImageMagick with proper options to preserve colors
  convert -background none images/icon16_vibrant.svg images/icon16_vibrant.png
  convert -background none images/icon48_vibrant.svg images/icon48_vibrant.png
  convert -background none images/icon128_vibrant.svg images/icon128_vibrant.png
  
  echo "Vibrant PNG icons created successfully!"
elif command -v rsvg-convert &> /dev/null; then
  echo "Converting SVGs to PNGs using rsvg-convert..."
  
  # Convert SVGs to PNGs using rsvg-convert with proper options
  rsvg-convert -w 16 -h 16 -f png images/icon16_vibrant.svg > images/icon16_vibrant.png
  rsvg-convert -w 48 -h 48 -f png images/icon48_vibrant.svg > images/icon48_vibrant.png
  rsvg-convert -w 128 -h 128 -f png images/icon128_vibrant.svg > images/icon128_vibrant.png
  
  echo "Vibrant PNG icons created successfully!"
else
  echo "Warning: Neither ImageMagick nor rsvg-convert found."
  echo "Please install one of these tools to convert SVG to PNG:"
  echo "  - ImageMagick: brew install imagemagick"
  echo "  - librsvg: brew install librsvg"
  echo ""
  echo "SVG files have been created in the images directory."
  echo "You can manually convert them to PNG using an online converter."
fi

# Create base64 versions if possible
if [ -f "images/icon16_vibrant.png" ] && [ -f "images/icon48_vibrant.png" ] && [ -f "images/icon128_vibrant.png" ]; then
  # Create base64 versions of the PNGs - for macOS
  base64 -i images/icon16_vibrant.png > images/icon16_vibrant.base64
  base64 -i images/icon48_vibrant.png > images/icon48_vibrant.base64
  base64 -i images/icon128_vibrant.png > images/icon128_vibrant.base64
  
  echo "Vibrant base64 versions created successfully!"
fi

echo "All vibrant gradient icons created in the images directory!" 