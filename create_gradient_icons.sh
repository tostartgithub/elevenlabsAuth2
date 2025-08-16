#!/bin/bash

# Create directory if it doesn't exist
mkdir -p images

# Function to create SVG with gradient and light spots
create_svg() {
  local size=$1
  local half_size=$((size / 2))
  local spot1_size=$((size / 4))
  local spot1_x=$((size / 4))
  local spot1_y=$((size / 4))
  local spot2_size=$((size / 5))
  local spot2_x=$((size * 3 / 4))
  local spot2_y=$((size * 3 / 4))

  cat > "images/icon${size}.svg" << EOF
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FF9D6C;stop-opacity:1" />
      <stop offset="50%" style="stop-color:#FF9D6C;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#B882FF;stop-opacity:1" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
      <stop offset="0%" style="stop-color:rgba(255,255,255,0.1);stop-opacity:1" />
      <stop offset="100%" style="stop-color:rgba(255,255,255,0);stop-opacity:1" />
    </radialGradient>
  </defs>
  <circle cx="${half_size}" cy="${half_size}" r="${half_size}" fill="url(#grad)" />
  <circle cx="${spot1_x}" cy="${spot1_y}" r="${spot1_size}" fill="rgba(255,255,255,0.7)" />
  <circle cx="${spot2_x}" cy="${spot2_y}" r="${spot2_size}" fill="rgba(255,255,255,0.7)" />
  <circle cx="${half_size}" cy="${half_size}" r="${half_size}" fill="url(#glow)" />
</svg>
EOF

  echo "Created images/icon${size}.svg"
}

# Create SVGs for different sizes
create_svg 16
create_svg 48
create_svg 128

# Check if we have the necessary tools for conversion
if command -v convert &> /dev/null; then
  echo "Converting SVGs to PNGs using ImageMagick..."
  
  # Convert SVGs to PNGs using ImageMagick with proper options to preserve colors
  convert -background none images/icon16.svg images/icon16.png
  convert -background none images/icon48.svg images/icon48.png
  convert -background none images/icon128.svg images/icon128.png
  
  echo "PNG icons created successfully!"
elif command -v rsvg-convert &> /dev/null; then
  echo "Converting SVGs to PNGs using rsvg-convert..."
  
  # Convert SVGs to PNGs using rsvg-convert with proper options
  rsvg-convert -w 16 -h 16 -f png images/icon16.svg > images/icon16.png
  rsvg-convert -w 48 -h 48 -f png images/icon48.svg > images/icon48.png
  rsvg-convert -w 128 -h 128 -f png images/icon128.svg > images/icon128.png
  
  echo "PNG icons created successfully!"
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
if [ -f "images/icon16.png" ] && [ -f "images/icon48.png" ] && [ -f "images/icon128.png" ]; then
  # Create base64 versions of the PNGs - for macOS
  base64 -i images/icon16.png > images/icon16.base64
  base64 -i images/icon48.png > images/icon48.base64
  base64 -i images/icon128.png > images/icon128.base64
  
  echo "Base64 versions created successfully!"
fi

echo "All gradient icons created in the images directory!" 