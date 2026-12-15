/**
 * VRodos Master Rendering Utilities
 */

var VRODOSMaster = window.VRODOSMaster || (window.VRODOSMaster = {});

function vrodosSetLinearWorkingTextureColorSpace( texture ) {

	if ( ! texture ) {
		return;
	}

	texture.colorSpace = THREE.LinearSRGBColorSpace;

}

( function () {

	if ( THREE.HDRLoader || THREE.RGBELoader ) {
		return;
	}

	// https://github.com/mrdoob/three.js/issues/5552
	// http://en.wikipedia.org/wiki/RGBE_image_format

	class RGBELoader extends THREE.DataTextureLoader {

		constructor( manager ) {

			super( manager );
			this.type = THREE.HalfFloatType;

		}

		// adapted from http://www.graphics.cornell.edu/~bjw/rgbe.html

		parse( buffer ) {

			const /* return codes for rgbe routines */
				//RGBE_RETURN_SUCCESS = 0,
				RGBE_RETURN_FAILURE = - 1;
				/* default error routine.  change this to change error handling */
				const rgbe_read_error = 1;
				const rgbe_write_error = 2;
				const rgbe_format_error = 3;
				const rgbe_memory_error = 4;
				const rgbe_error = function ( rgbe_error_code, msg ) {

					switch ( rgbe_error_code ) {

						case rgbe_read_error:
							console.error( `THREE.RGBELoader Read Error: ${   msg || ''}` );
							break;
						case rgbe_write_error:
							console.error( `THREE.RGBELoader Write Error: ${   msg || ''}` );
							break;
						case rgbe_format_error:
							console.error( `THREE.RGBELoader Bad File Format: ${   msg || ''}` );
							break;
						default:
						case rgbe_memory_error:
							console.error( `THREE.RGBELoader: Error: ${   msg || ''}` );

					}

					return RGBE_RETURN_FAILURE;

				};
				/* offsets to red, green, and blue components in a data (float) pixel */
				//RGBE_DATA_RED = 0,
				//RGBE_DATA_GREEN = 1,
				//RGBE_DATA_BLUE = 2,

				/* number of floats per pixel, use 4 since stored in rgba image format */
				//RGBE_DATA_SIZE = 4,

				/* flags indicating which fields in an rgbe_header_info are valid */
				const RGBE_VALID_PROGRAMTYPE = 1;
				const RGBE_VALID_FORMAT = 2;
				const RGBE_VALID_DIMENSIONS = 4;
				const NEWLINE = '\n';
				const fgets = function ( buffer, lineLimit, consume ) {

					const chunkSize = 128;
					lineLimit = ! lineLimit ? 1024 : lineLimit;
					let p = buffer.pos;
						let i = - 1;
						let len = 0;
						let s = '';
						let chunk = String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );
					while ( ( i = chunk.indexOf( NEWLINE ) ) < 0 && len < lineLimit && p < buffer.byteLength ) {

						s += chunk;
						len += chunk.length;
						p += chunkSize;
						chunk += String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );

					}

					if ( i > - 1 ) {

						/*for (i=l-1; i>=0; i--) {
          	byteCode = m.charCodeAt(i);
          	if (byteCode > 0x7f && byteCode <= 0x7ff) byteLen++;
          	else if (byteCode > 0x7ff && byteCode <= 0xffff) byteLen += 2;
          	if (byteCode >= 0xDC00 && byteCode <= 0xDFFF) i--; //trail surrogate
          }*/
						if ( consume !== false ) buffer.pos += len + i + 1;
						return s + chunk.slice( 0, i );

					}

					return false;

				};
				/* minimal header reading.  modify if you want to parse more information */
				const RGBE_ReadHeader = function ( buffer ) {

					// regexes to parse header info fields
					const magic_token_re = /^#\?(\S+)/;
						const gamma_re = /^\s*GAMMA\s*=\s*(\d+(\.\d+)?)\s*$/;
						const exposure_re = /^\s*EXPOSURE\s*=\s*(\d+(\.\d+)?)\s*$/;
						const format_re = /^\s*FORMAT=(\S+)\s*$/;
						const dimensions_re = /^\s*-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/;
						// RGBE format header struct
						const header = {
							valid: 0,
							/* indicate which fields are valid */

							string: '',
							/* the actual header string */

							comments: '',
							/* comments found in header */

							programtype: 'RGBE',
							/* listed at beginning of file to identify it after "#?". defaults to "RGBE" */

							format: '',
							/* RGBE format, default 32-bit_rle_rgbe */

							gamma: 1.0,
							/* image has already been gamma corrected with given gamma. defaults to 1.0 (no correction) */

							exposure: 1.0,
							/* a value of 1.0 in an image corresponds to <exposure> watts/steradian/m^2. defaults to 1.0 */

							width: 0,
							height: 0 /* image dimensions, width/height */
						};

					let line; let match;
					if ( buffer.pos >= buffer.byteLength || ! ( line = fgets( buffer ) ) ) {

						return rgbe_error( rgbe_read_error, 'no header found' );

					}

					/* if you want to require the magic token then uncomment the next line */
					if ( ! ( match = line.match( magic_token_re ) ) ) {

						return rgbe_error( rgbe_format_error, 'bad initial token' );

					}

					header.valid |= RGBE_VALID_PROGRAMTYPE;
					header.programtype = match[ 1 ];
					header.string += `${line  }\n`;
					while ( true ) {

						line = fgets( buffer );
						if ( line === false ) break;
						header.string += `${line  }\n`;
						if ( line.charAt( 0 ) === '#' ) {

							header.comments += `${line  }\n`;
							continue; // comment line

						}

						if ( ( match = line.match( gamma_re ) ) ) {

							header.gamma = parseFloat( match[ 1 ] );

						}

						if ( ( match = line.match( exposure_re ) ) ) {

							header.exposure = parseFloat( match[ 1 ] );

						}

						if ( ( match = line.match( format_re ) ) ) {

							header.valid |= RGBE_VALID_FORMAT;
							header.format = match[ 1 ]; //'32-bit_rle_rgbe';

						}

						if ( ( match = line.match( dimensions_re ) ) ) {

							header.valid |= RGBE_VALID_DIMENSIONS;
							header.height = parseInt( match[ 1 ], 10 );
							header.width = parseInt( match[ 2 ], 10 );

						}

						if ( header.valid & RGBE_VALID_FORMAT && header.valid & RGBE_VALID_DIMENSIONS ) break;

					}

					if ( ! ( header.valid & RGBE_VALID_FORMAT ) ) {

						return rgbe_error( rgbe_format_error, 'missing format specifier' );

					}

					if ( ! ( header.valid & RGBE_VALID_DIMENSIONS ) ) {

						return rgbe_error( rgbe_format_error, 'missing image size specifier' );

					}

					return header;

				};
				const RGBE_ReadPixels_RLE = function ( buffer, w, h ) {

					const scanline_width = w;
					if (
					// run length encoding is not allowed so read flat
						scanline_width < 8 || scanline_width > 0x7fff ||
        // this file is not run length encoded
        buffer[ 0 ] !== 2 || buffer[ 1 ] !== 2 || buffer[ 2 ] & 0x80 ) {

						// return the flat buffer
						return new Uint8Array( buffer );

					}

					if ( scanline_width !== ( buffer[ 2 ] << 8 | buffer[ 3 ] ) ) {

						return rgbe_error( rgbe_format_error, 'wrong scanline width' );

					}

					const data_rgba = new Uint8Array( 4 * w * h );
					if ( ! data_rgba.length ) {

						return rgbe_error( rgbe_memory_error, 'unable to allocate buffer space' );

					}

					let offset = 0;
						let pos = 0;
					const ptr_end = 4 * scanline_width;
					const rgbeStart = new Uint8Array( 4 );
					const scanline_buffer = new Uint8Array( ptr_end );
					let num_scanlines = h;

					// read in each successive scanline
					while ( num_scanlines > 0 && pos < buffer.byteLength ) {

						if ( pos + 4 > buffer.byteLength ) {

							return rgbe_error( rgbe_read_error );

						}

						rgbeStart[ 0 ] = buffer[ pos ++ ];
						rgbeStart[ 1 ] = buffer[ pos ++ ];
						rgbeStart[ 2 ] = buffer[ pos ++ ];
						rgbeStart[ 3 ] = buffer[ pos ++ ];
						if ( rgbeStart[ 0 ] !== 2 || rgbeStart[ 1 ] !== 2 || ( rgbeStart[ 2 ] << 8 | rgbeStart[ 3 ] ) !== scanline_width ) {

							return rgbe_error( rgbe_format_error, 'bad rgbe scanline format' );

						}

						// read each of the four channels for the scanline into the buffer
						// first red, then green, then blue, then exponent
						let ptr = 0;
							let count;
						while ( ptr < ptr_end && pos < buffer.byteLength ) {

							count = buffer[ pos ++ ];
							const isEncodedRun = count > 128;
							if ( isEncodedRun ) count -= 128;
							if ( count === 0 || ptr + count > ptr_end ) {

								return rgbe_error( rgbe_format_error, 'bad scanline data' );

							}

							if ( isEncodedRun ) {

								// a (encoded) run of the same value
								const byteValue = buffer[ pos ++ ];
								for ( let i = 0; i < count; i ++ ) {

									scanline_buffer[ ptr ++ ] = byteValue;

								}
								//ptr += count;

							} else {

								// a literal-run
								scanline_buffer.set( buffer.subarray( pos, pos + count ), ptr );
								ptr += count;
								pos += count;

							}

						}

						// now convert data from buffer into rgba
						// first red, then green, then blue, then exponent (alpha)
						const l = scanline_width; //scanline_buffer.byteLength;
						for ( let i = 0; i < l; i ++ ) {

							let off = 0;
							data_rgba[ offset ] = scanline_buffer[ i + off ];
							off += scanline_width; //1;
							data_rgba[ offset + 1 ] = scanline_buffer[ i + off ];
							off += scanline_width; //1;
							data_rgba[ offset + 2 ] = scanline_buffer[ i + off ];
							off += scanline_width; //1;
							data_rgba[ offset + 3 ] = scanline_buffer[ i + off ];
							offset += 4;

						}

						num_scanlines --;

					}

					return data_rgba;

				};

			const RGBEByteToRGBFloat = function ( sourceArray, sourceOffset, destArray, destOffset ) {

				const e = sourceArray[ sourceOffset + 3 ];
				const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;
				destArray[ destOffset + 0 ] = sourceArray[ sourceOffset + 0 ] * scale;
				destArray[ destOffset + 1 ] = sourceArray[ sourceOffset + 1 ] * scale;
				destArray[ destOffset + 2 ] = sourceArray[ sourceOffset + 2 ] * scale;
				destArray[ destOffset + 3 ] = 1;

			};

			const RGBEByteToRGBHalf = function ( sourceArray, sourceOffset, destArray, destOffset ) {

				const e = sourceArray[ sourceOffset + 3 ];
				const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;

				// clamping to 65504, the maximum representable value in float16
				destArray[ destOffset + 0 ] = THREE.DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 0 ] * scale, 65504 ) );
				destArray[ destOffset + 1 ] = THREE.DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 1 ] * scale, 65504 ) );
				destArray[ destOffset + 2 ] = THREE.DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 2 ] * scale, 65504 ) );
				destArray[ destOffset + 3 ] = THREE.DataUtils.toHalfFloat( 1 );

			};

			const byteArray = new Uint8Array( buffer );
			byteArray.pos = 0;
			const rgbe_header_info = RGBE_ReadHeader( byteArray );
			if ( RGBE_RETURN_FAILURE !== rgbe_header_info ) {

				const w = rgbe_header_info.width;
					const h = rgbe_header_info.height;
					const image_rgba_data = RGBE_ReadPixels_RLE( byteArray.subarray( byteArray.pos ), w, h );
				if ( RGBE_RETURN_FAILURE !== image_rgba_data ) {

					let data; let type;
					let numElements;
					switch ( this.type ) {

						case THREE.FloatType: {
							numElements = image_rgba_data.length / 4;
							const floatArray = new Float32Array( numElements * 4 );
							for ( let j = 0; j < numElements; j ++ ) {

								RGBEByteToRGBFloat( image_rgba_data, j * 4, floatArray, j * 4 );

							}

							data = floatArray;
							type = THREE.FloatType;
							break;
						}
						case THREE.HalfFloatType: {
							numElements = image_rgba_data.length / 4;
							const halfArray = new Uint16Array( numElements * 4 );
							for ( let j = 0; j < numElements; j ++ ) {

								RGBEByteToRGBHalf( image_rgba_data, j * 4, halfArray, j * 4 );

							}

							data = halfArray;
							type = THREE.HalfFloatType;
							break;
						}
						default:
							console.error( 'THREE.RGBELoader: unsupported type: ', this.type );
							break;

					}

					return {
						width: w,
						height: h,
						data,
						header: rgbe_header_info.string,
						gamma: rgbe_header_info.gamma,
						exposure: rgbe_header_info.exposure,
						type
					};

				}

			}

			return null;

		}
		setDataType( value ) {

			this.type = value;
			return this;

		}
		load( url, onLoad, onProgress, onError ) {

			function onLoadCallback( texture, texData ) {

				switch ( texture.type ) {

					case THREE.FloatType:
					case THREE.HalfFloatType:
						vrodosSetLinearWorkingTextureColorSpace( texture );
						texture.minFilter = THREE.LinearFilter;
						texture.magFilter = THREE.LinearFilter;
						texture.generateMipmaps = false;
						texture.flipY = true;
						break;
					default:
						break;

				}

				if ( onLoad ) onLoad( texture, texData );

			}

			return super.load( url, onLoadCallback, onProgress, onError );

		}

	}

	THREE.HDRLoader = RGBELoader;
	THREE.RGBELoader = RGBELoader;

} )();

const VRODOS_NAVMESH_DEFAULTS = {
    maxStepHeight: 0.6,
    maxDropHeight: 1.0,
    maxSlope: 45
};

const VRODOS_TERRAIN_MATTE_NORMAL_SCALE = 0.22;
const VRODOS_TERRAIN_MATTE_ENV_MAP_CAP = 0.08;
const VRODOS_TERRAIN_SOFT_SHADOW_LIFT_STRENGTH = 1.0;
const VRODOS_TERRAIN_SOFT_SHADOW_TARGET = 1.0;
const VRODOS_TERRAIN_SOFT_SHADOW_GAP_START = 0.00008;
const VRODOS_TERRAIN_SOFT_SHADOW_GAP_END = 0.012;

function vrodosClamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function vrodosGetTerrainMatteNormalScale() {
    if (typeof window !== 'undefined') {
        if (window.VRODOS_DEBUG && window.VRODOS_DEBUG.disableTerrainNormalMap === true) {
            return 0;
        }
        if (window.VRODOS_DEBUG && typeof window.VRODOS_DEBUG.terrainNormalScale === 'number') {
            return vrodosClamp(window.VRODOS_DEBUG.terrainNormalScale, 0, 1);
        }
        if (window.location && window.location.search) {
            try {
                const params = new URLSearchParams(window.location.search);
                if (params.get('vrodos_debug_disable_terrain_normal_map') === '1') {
                    return 0;
                }
                if (params.has('vrodos_debug_terrain_normal_scale')) {
                    const value = parseFloat(params.get('vrodos_debug_terrain_normal_scale'));
                    if (isFinite(value)) {
                        return vrodosClamp(value, 0, 1);
                    }
                }
            } catch (err) {
                // Ignore malformed debug query strings.
            }
        }
    }

    return VRODOS_TERRAIN_MATTE_NORMAL_SCALE;
}

function vrodosGetTerrainSoftShadowLiftStrength() {
    if (typeof window !== 'undefined') {
        if (window.VRODOS_DEBUG && window.VRODOS_DEBUG.disableTerrainSoftShadowLift === true) {
            return 0;
        }
        if (window.VRODOS_DEBUG && typeof window.VRODOS_DEBUG.terrainSoftShadowLiftStrength === 'number') {
            return vrodosClamp(window.VRODOS_DEBUG.terrainSoftShadowLiftStrength, 0, 1);
        }
        if (window.location && window.location.search) {
            try {
                const params = new URLSearchParams(window.location.search);
                if (params.get('vrodos_debug_disable_terrain_soft_shadow_lift') === '1') {
                    return 0;
                }
                if (params.has('vrodos_debug_terrain_soft_shadow_lift_strength')) {
                    const value = parseFloat(params.get('vrodos_debug_terrain_soft_shadow_lift_strength'));
                    if (isFinite(value)) {
                        return vrodosClamp(value, 0, 1);
                    }
                }
            } catch (err) {
                // Ignore malformed debug query strings.
            }
        }
    }

    return VRODOS_TERRAIN_SOFT_SHADOW_LIFT_STRENGTH;
}

function vrodosGetTerrainSoftShadowNumber(debugKey, queryKey, fallback, min, max) {
    if (typeof window !== 'undefined') {
        if (window.VRODOS_DEBUG && typeof window.VRODOS_DEBUG[debugKey] === 'number') {
            return vrodosClamp(window.VRODOS_DEBUG[debugKey], min, max);
        }
        if (window.location && window.location.search) {
            try {
                const params = new URLSearchParams(window.location.search);
                if (params.has(queryKey)) {
                    const value = parseFloat(params.get(queryKey));
                    if (isFinite(value)) {
                        return vrodosClamp(value, min, max);
                    }
                }
            } catch (err) {
                // Ignore malformed debug query strings.
            }
        }
    }

    return fallback;
}

function vrodosCreateHiddenNavmeshMaterial(_sourceMaterial) {
    const material = new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        colorWrite: false,
        depthWrite: false
    });
    material.userData = material.userData || {};
    material.userData.vrodosHiddenNavmeshMaterial = true;
    return material;
}

function vrodosApplyTextureQuality(texture, options, isColorTexture) {
    if (!texture) {
        return;
    }

    const applied = options.textureQualityApplied;
    if (applied && applied.has(texture) && (!isColorTexture || applied.get(texture))) return;
    if (applied) applied.set(texture, Boolean(isColorTexture));
    const colorSpace = texture.colorSpace;
    const anisotropy = texture.anisotropy;
    const magFilter = texture.magFilter;
    const minFilter = texture.minFilter;
    const generateMipmaps = texture.generateMipmaps;

    if (isColorTexture) {
        texture.colorSpace = THREE.SRGBColorSpace;
    }

    if (!texture.isVideoTexture && typeof options.maxAnisotropy === 'number' && options.maxAnisotropy > 0) {
        const targetAnisotropy = Math.min(
            options.maxAnisotropy,
            options.headsetProfile || options.renderQuality !== 'high' ? 8 : 16
        );
        texture.anisotropy = options.headsetProfile
            ? targetAnisotropy
            : Math.max(texture.anisotropy || 0, targetAnisotropy);
    }

    if (!texture.isVideoTexture) {
        if (typeof THREE.LinearFilter !== 'undefined') {
            texture.magFilter = THREE.LinearFilter;
        }
        // Compressed textures ship their mip chain; WebGL cannot generate it.
        if (texture.isCompressedTexture) {
            texture.generateMipmaps = false;
            texture.minFilter = texture.mipmaps.length > 1
                ? THREE.LinearMipmapLinearFilter
                : THREE.LinearFilter;
        } else {
            if (typeof THREE.LinearMipmapLinearFilter !== 'undefined') {
                texture.minFilter = THREE.LinearMipmapLinearFilter;
            }
            texture.generateMipmaps = true;
        }
    }

    if (texture.colorSpace !== colorSpace || texture.anisotropy !== anisotropy ||
        texture.magFilter !== magFilter || texture.minFilter !== minFilter ||
        texture.generateMipmaps !== generateMipmaps) {
        texture.needsUpdate = true;
    }
}

function vrodosGetExplicitMaterialOverrides(entityEl) {
    if (!entityEl) {
        return {};
    }

    const rawOverrides = typeof entityEl.getDOMAttribute === 'function'
        ? (entityEl.getDOMAttribute('material') || {})
        : (entityEl.getAttribute('material') || {});
    const overrides = rawOverrides && typeof rawOverrides === 'object' ? rawOverrides : {};

    if (entityEl.getAttribute) {
        overrides.vrodosMaterialRole = entityEl.getAttribute('data-vrodos-material-role') || 'auto';
        overrides.vrodosTerrainMaterialCandidate =
            entityEl.getAttribute('data-vrodos-walkable-type') !== 'building' && (
                entityEl.hasAttribute('data-vrodos-navmesh') ||
                entityEl.getAttribute('data-vrodos-collision-category') === 'walkable-surface'
            );
    }

    return overrides;
}

function vrodosNormalizeMaterialRole(value) {
    const role = String(value || '').trim().toLowerCase();
    return ['auto', 'terrain-matte', 'authored-pbr', 'wet-glossy'].includes(role) ? role : 'auto';
}

function vrodosHasStrongAuthoredPbrIntent(material) {
    if (!material) {
        return false;
    }

    const metalness = typeof material.userData.vrodosBaseMetalness === 'number'
        ? material.userData.vrodosBaseMetalness
        : material.metalness;
    const roughness = typeof material.userData.vrodosBaseRoughness === 'number'
        ? material.userData.vrodosBaseRoughness
        : material.roughness;
    const envMapIntensity = typeof material.userData.vrodosBaseEnvMapIntensity === 'number'
        ? material.userData.vrodosBaseEnvMapIntensity
        : material.envMapIntensity;

    return (typeof metalness === 'number' && metalness > 0.35) ||
        (typeof roughness === 'number' && roughness < 0.28) ||
        (typeof envMapIntensity === 'number' && envMapIntensity > 1.25) ||
        (typeof material.clearcoat === 'number' && material.clearcoat > 0.15) ||
        ((material.userData.vrodosHeadsetGlassSource?.transmission ?? material.transmission) > 0.05);
}

function vrodosResolveMaterialRole(material, overrides) {
    const materialOverrides = overrides || {};
    const authoredRole = vrodosNormalizeMaterialRole(materialOverrides.vrodosMaterialRole);
    let role = authoredRole;
    if (role === 'auto') {
        role = materialOverrides.vrodosTerrainMaterialCandidate && !vrodosHasStrongAuthoredPbrIntent(material)
            ? 'terrain-matte'
            : 'authored-pbr';
    }

    return role;
}

function vrodosApplyMaterialRole(material, overrides) {
    if (!material || !material.userData) {
        return;
    }

    if (typeof material.userData.vrodosBaseRoughness === 'undefined' && typeof material.roughness === 'number') {
        material.userData.vrodosBaseRoughness = material.roughness;
    }
    if (typeof material.userData.vrodosBaseMetalness === 'undefined' && typeof material.metalness === 'number') {
        material.userData.vrodosBaseMetalness = material.metalness;
    }
    if (!material.userData.vrodosBaseNormalScale && material.normalScale && typeof material.normalScale.clone === 'function') {
        material.userData.vrodosBaseNormalScale = material.normalScale.clone();
    }

    const role = vrodosResolveMaterialRole(material, overrides);
    material.userData.vrodosMaterialRole = role;
    material.userData.vrodosMaterialRoleEnvMapCap = null;

    if (role === 'terrain-matte') {
        if (typeof material.side !== 'undefined' && typeof THREE.FrontSide !== 'undefined') {
            material.side = THREE.FrontSide;
        }
        if (typeof material.metalness === 'number') {
            material.metalness = 0;
        }
        if (typeof material.roughness === 'number') {
            material.roughness = Math.max(material.roughness, 0.94);
        }
        if (typeof material.envMapIntensity === 'number') {
            material.envMapIntensity = Math.min(material.envMapIntensity, VRODOS_TERRAIN_MATTE_ENV_MAP_CAP);
        }
        material.userData.vrodosMaterialRoleEnvMapCap = VRODOS_TERRAIN_MATTE_ENV_MAP_CAP;
        if (material.normalMap && material.normalScale && material.userData.vrodosBaseNormalScale && typeof material.normalScale.copy === 'function') {
            const terrainNormalScale = vrodosGetTerrainMatteNormalScale();
            material.normalScale.copy(material.userData.vrodosBaseNormalScale).multiplyScalar(terrainNormalScale);
            material.userData.vrodosTerrainNormalScaleFactor = terrainNormalScale;
        }
    } else if (role === 'wet-glossy') {
        if (typeof material.envMapIntensity === 'number') {
            material.envMapIntensity = Math.min(material.envMapIntensity, 1.25);
        }
        material.userData.vrodosMaterialRoleEnvMapCap = 1.25;
        if (material.normalMap && material.normalScale && material.userData.vrodosBaseNormalScale && typeof material.normalScale.copy === 'function') {
            material.normalScale.copy(material.userData.vrodosBaseNormalScale);
        }
    } else if (material.normalMap && material.normalScale && material.userData.vrodosBaseNormalScale && typeof material.normalScale.copy === 'function') {
        material.normalScale.copy(material.userData.vrodosBaseNormalScale);
    }
}

function vrodosApplyShadowCastingSide(material) {
    if (!material || typeof material.shadowSide === 'undefined') {
        return;
    }

    if (material.userData && material.userData.vrodosMaterialRole === 'terrain-matte') {
        if (typeof THREE.FrontSide !== 'undefined') {
            material.shadowSide = THREE.FrontSide;
        }
        return;
    }

    if (typeof THREE.FrontSide !== 'undefined') {
        material.shadowSide = THREE.FrontSide;
    }
}

function vrodosGetReflectionShadowStrength(options) {
    if (!options || !options.shadowAwareReflections) {
        return 0;
    }

    switch (options.reflectionOcclusionMode) {
        case 'strong':
            return 0.96;
        case 'off':
            return 0;
        case 'auto':
        default:
            return 0.82;
    }
}

function vrodosGetGlobalReflectionStrength(options) {
    return options && options.reflectionsEnabled === false ? 0 : 1;
}

function vrodosCanUseReflectionShadowPatch(material) {
    return Boolean(material && (
        material.isMeshStandardMaterial ||
        material.isMeshPhysicalMaterial ||
        material.isMeshPhongMaterial
    ));
}

function vrodosCanUseTerrainSoftShadowPatch(material) {
    return Boolean(material && (
        material.isMeshStandardMaterial ||
        material.isMeshPhysicalMaterial ||
        material.isMeshPhongMaterial ||
        material.isMeshLambertMaterial ||
        material.isMeshToonMaterial
    ));
}

function vrodosInstallReflectionShadowPatch(material) {
    if (!material || !material.userData || !vrodosCanUseReflectionShadowPatch(material) || material.userData.vrodosReflectionShadowPatched) {
        return;
    }

    const previousOnBeforeCompile = material.onBeforeCompile;
    const previousCustomProgramCacheKey = material.customProgramCacheKey;
    const reflectionShadowUniform = material.userData.vrodosReflectionShadowUniform || { value: 0 };
    const reflectionGlobalUniform = material.userData.vrodosReflectionGlobalUniform || { value: 1 };

    material.userData.vrodosReflectionShadowUniform = reflectionShadowUniform;
    material.userData.vrodosReflectionGlobalUniform = reflectionGlobalUniform;
    material.userData.vrodosReflectionShadowPatched = true;

    material.onBeforeCompile = function (shader, renderer) {
        if (typeof previousOnBeforeCompile === 'function') {
            previousOnBeforeCompile.call(this, shader, renderer);
        }

        shader.uniforms.vrodosReflectionShadowStrength = reflectionShadowUniform;
        shader.uniforms.vrodosReflectionGlobalStrength = reflectionGlobalUniform;

        const functionSource = [
            'uniform float vrodosReflectionShadowStrength;',
            'uniform float vrodosReflectionGlobalStrength;',
            'float vrodosGetDirectionalReflectionShadow() {',
            '  float shadowVisibility = 1.0;',
            '  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0',
            '    DirectionalLightShadow directionalLightShadow;',
            '    #pragma unroll_loop_start',
            '    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {',
            '      directionalLightShadow = directionalLightShadows[ i ];',
            '      shadowVisibility = min( shadowVisibility, receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0 );',
            '    }',
            '    #pragma unroll_loop_end',
            '  #endif',
            '  return mix( 1.0, shadowVisibility, vrodosReflectionShadowStrength );',
            '}',
            ''
        ].join('\n');

        if (shader.fragmentShader.indexOf('vrodosGetDirectionalReflectionShadow') === -1) {
            shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${functionSource}void main() {`);
        }

        const lightingEndPatch = [
            '#include <lights_fragment_end>',
            'float vrodosReflectionShadow = vrodosGetDirectionalReflectionShadow();',
            'float vrodosReflectionSpecular = vrodosReflectionGlobalStrength * vrodosReflectionShadow;',
            '#if defined( RE_Direct )',
            '  reflectedLight.directSpecular *= vrodosReflectionSpecular;',
            '#endif',
            '#if defined( RE_IndirectSpecular )',
            '  reflectedLight.indirectSpecular *= vrodosReflectionSpecular;',
            '#endif',
            '#ifdef USE_CLEARCOAT',
            '  clearcoatSpecularDirect *= vrodosReflectionSpecular;',
            '  clearcoatSpecularIndirect *= vrodosReflectionSpecular;',
            '#endif',
            '#ifdef USE_SHEEN',
            '  sheenSpecularDirect *= vrodosReflectionSpecular;',
            '  sheenSpecularIndirect *= vrodosReflectionSpecular;',
            '#endif'
        ].join('\n');

        const hasLightingEndChunk = shader.fragmentShader.indexOf('#include <lights_fragment_end>') !== -1;
        if (hasLightingEndChunk) {
            shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', lightingEndPatch);
        }

        const outgoingLightLine = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
        if (hasLightingEndChunk && shader.fragmentShader.indexOf(outgoingLightLine) !== -1) {
            const glintPatch = [
                outgoingLightLine,
                'float vrodosSunGlintLuma = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );',
                'float vrodosSunGlintMask = smoothstep( 0.55, 1.35, vrodosSunGlintLuma );',
                'outgoingLight *= mix( 1.0, vrodosReflectionSpecular, vrodosSunGlintMask );'
            ].join('\n');
            shader.fragmentShader = shader.fragmentShader.replace(outgoingLightLine, glintPatch);
        }

        const phongOutgoingLightLine = 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;';
        if (hasLightingEndChunk && shader.fragmentShader.indexOf(phongOutgoingLightLine) !== -1) {
            const phongGlintPatch = [
                phongOutgoingLightLine,
                'float vrodosSunGlintLuma = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );',
                'float vrodosSunGlintMask = smoothstep( 0.55, 1.35, vrodosSunGlintLuma );',
                'outgoingLight *= mix( 1.0, vrodosReflectionSpecular, vrodosSunGlintMask );'
            ].join('\n');
            shader.fragmentShader = shader.fragmentShader.replace(phongOutgoingLightLine, phongGlintPatch);
        }
    };

    material.customProgramCacheKey = function () {
        const previousKey = typeof previousCustomProgramCacheKey === 'function'
            ? previousCustomProgramCacheKey.call(this)
            : '';
        return `${previousKey}|vrodos-reflection-shadow-v3`;
    };

    material.needsUpdate = true;
}

function vrodosInstallTerrainSoftShadowPatch(material) {
    if (!material || !material.userData || !vrodosCanUseTerrainSoftShadowPatch(material)) {
        return;
    }

    const terrainShadowLiftUniform = material.userData.vrodosTerrainShadowLiftUniform || { value: 0 };
    const terrainShadowTargetUniform = material.userData.vrodosTerrainShadowTargetUniform || { value: VRODOS_TERRAIN_SOFT_SHADOW_TARGET };
    const terrainShadowGapStartUniform = material.userData.vrodosTerrainShadowGapStartUniform || { value: VRODOS_TERRAIN_SOFT_SHADOW_GAP_START };
    const terrainShadowGapEndUniform = material.userData.vrodosTerrainShadowGapEndUniform || { value: VRODOS_TERRAIN_SOFT_SHADOW_GAP_END };
    material.userData.vrodosTerrainShadowLiftUniform = terrainShadowLiftUniform;
    material.userData.vrodosTerrainShadowTargetUniform = terrainShadowTargetUniform;
    material.userData.vrodosTerrainShadowGapStartUniform = terrainShadowGapStartUniform;
    material.userData.vrodosTerrainShadowGapEndUniform = terrainShadowGapEndUniform;

    if (material.userData.vrodosTerrainSoftShadowPatched) {
        return;
    }

    const previousOnBeforeCompile = material.onBeforeCompile;
    const previousCustomProgramCacheKey = material.customProgramCacheKey;
    material.userData.vrodosTerrainSoftShadowPatched = true;

    material.onBeforeCompile = function (shader, renderer) {
        if (typeof previousOnBeforeCompile === 'function') {
            previousOnBeforeCompile.call(this, shader, renderer);
        }

        shader.uniforms.vrodosTerrainShadowLiftStrength = terrainShadowLiftUniform;
        shader.uniforms.vrodosTerrainShadowTarget = terrainShadowTargetUniform;
        shader.uniforms.vrodosTerrainShadowGapStart = terrainShadowGapStartUniform;
        shader.uniforms.vrodosTerrainShadowGapEnd = terrainShadowGapEndUniform;

        // Three r185 uses sampler2DShadow for PCF shadow maps, so raw depth reads
        // must only be emitted for non-PCF shadow map variants.
        const functionSource = [
            'uniform float vrodosTerrainShadowLiftStrength;',
            'uniform float vrodosTerrainShadowTarget;',
            'uniform float vrodosTerrainShadowGapStart;',
            'uniform float vrodosTerrainShadowGapEnd;',
            '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0',
            '#ifndef SHADOWMAP_TYPE_PCF',
            'float vrodosGetTerrainSelfShadowSampleMask( sampler2D shadowMap, vec2 uv, float compareDepth ) {',
            '  #ifdef SHADOWMAP_TYPE_VSM',
            '    float sampleDepth = texture2D( shadowMap, uv ).r;',
            '  #else',
            '    float sampleDepth = texture2D( shadowMap, uv ).r;',
            '  #endif',
            '  #ifdef USE_REVERSED_DEPTH_BUFFER',
            '    float sampleGap = sampleDepth - compareDepth;',
            '  #else',
            '  float sampleGap = compareDepth - sampleDepth;',
            '  #endif',
            '  float occluding = step( 0.0, sampleGap );',
            '  return occluding * ( 1.0 - smoothstep( vrodosTerrainShadowGapStart, vrodosTerrainShadowGapEnd, sampleGap ) );',
            '}',
            '#endif',
            '#endif',
            'float vrodosGetTerrainDirectionalShadowLift() {',
            '  float shadowLift = 1.0;',
            '  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0',
            '    DirectionalLightShadow directionalLightShadow;',
            '    vec4 terrainShadowCoord;',
            '    vec2 terrainShadowTexel;',
            '    #pragma unroll_loop_start',
            '    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {',
            '      directionalLightShadow = directionalLightShadows[ i ];',
            '      terrainShadowCoord = vDirectionalShadowCoord[ i ];',
            '      terrainShadowCoord.xyz /= terrainShadowCoord.w;',
            '      terrainShadowCoord.z += directionalLightShadow.shadowBias;',
            '      bool terrainShadowInFrustum = terrainShadowCoord.x >= 0.0 && terrainShadowCoord.x <= 1.0 && terrainShadowCoord.y >= 0.0 && terrainShadowCoord.y <= 1.0 && terrainShadowCoord.z <= 1.0;',
            '      if ( receiveShadow && terrainShadowInFrustum ) {',
            '        float terrainShadowVisibility = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );',
            '        #ifdef SHADOWMAP_TYPE_PCF',
            '        float terrainSelfShadowMask = 0.0;',
            '        #else',
            '        terrainShadowTexel = vec2( 1.0 ) / directionalLightShadow.shadowMapSize;',
            '        float terrainSelfShadowMask = vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy, terrainShadowCoord.z );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( 1.0, 0.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( -1.0, 0.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( 0.0, 1.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( 0.0, -1.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( 1.0, 1.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( -1.0, 1.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( 1.0, -1.0 ), terrainShadowCoord.z ) );',
            '        terrainSelfShadowMask = max( terrainSelfShadowMask, vrodosGetTerrainSelfShadowSampleMask( directionalShadowMap[ i ], terrainShadowCoord.xy + terrainShadowTexel * vec2( -1.0, -1.0 ), terrainShadowCoord.z ) );',
            '        #endif',
            '        float terrainSoftShadowMask = 1.0 - smoothstep( 0.90, 0.995, terrainShadowVisibility );',
            '        float terrainLiftTarget = max( terrainShadowVisibility, vrodosTerrainShadowTarget );',
            '        float terrainLift = mix( 1.0, terrainLiftTarget / max( terrainShadowVisibility, 0.001 ), terrainSelfShadowMask * terrainSoftShadowMask * vrodosTerrainShadowLiftStrength );',
            '        shadowLift = max( shadowLift, terrainLift );',
            '      }',
            '    }',
            '    #pragma unroll_loop_end',
            '  #endif',
            '  return shadowLift;',
            '}',
            ''
        ].join('\n');

        if (shader.fragmentShader.indexOf('vrodosGetTerrainDirectionalShadowLift') === -1) {
            shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${functionSource}void main() {`);
        }

        const lightsBeginChunk = '#include <lights_fragment_begin>';
        if (shader.fragmentShader.indexOf(lightsBeginChunk) !== -1 &&
            shader.fragmentShader.indexOf('vrodosTerrainShadowLift = vrodosGetTerrainDirectionalShadowLift();') === -1) {
            const terrainShadowPatch = [
                lightsBeginChunk,
                'float vrodosTerrainShadowLift = vrodosGetTerrainDirectionalShadowLift();',
                'reflectedLight.directDiffuse *= vrodosTerrainShadowLift;',
                '#if defined( RE_Direct )',
                '  reflectedLight.directSpecular *= vrodosTerrainShadowLift;',
                '#endif'
            ].join('\n');
            shader.fragmentShader = shader.fragmentShader.replace(lightsBeginChunk, terrainShadowPatch);
        }
    };

    material.customProgramCacheKey = function () {
        const previousKey = typeof previousCustomProgramCacheKey === 'function'
            ? previousCustomProgramCacheKey.call(this)
            : '';
        return `${previousKey}|vrodos-terrain-soft-shadow-v4`;
    };

    material.needsUpdate = true;
}

function vrodosGetTargetEnvMapIntensity(material, options) {
    if (!material || typeof material.envMapIntensity === 'undefined') {
        return 0;
    }

    const reflectionSource = options.reflectionSource || (options.environmentMap ? 'hdr' : 'none');
    const globalReflectionStrength = vrodosGetGlobalReflectionStrength(options);
    const reflectionsDisabled = globalReflectionStrength <= 0 || reflectionSource === 'none';
    material.userData = material.userData || {};
    if (typeof material.userData.vrodosBaseEnvMapIntensity === 'undefined') {
        material.userData.vrodosBaseEnvMapIntensity = material.envMapIntensity || 1;
    }

    let targetEnvMapIntensity = material.userData.vrodosBaseEnvMapIntensity;
    if (reflectionsDisabled) {
        targetEnvMapIntensity = 0;
    } else if (options.reflectionProfile === 'soft') {
        targetEnvMapIntensity = reflectionSource === 'takram-sky'
            ? Math.max(material.userData.vrodosBaseEnvMapIntensity * 0.9, 0.75)
            : Math.max(material.userData.vrodosBaseEnvMapIntensity * 0.5, 0.3);
    } else if (options.renderQuality === 'high') {
        targetEnvMapIntensity = options.reflectionProfile === 'enhanced'
            ? Math.max(material.userData.vrodosBaseEnvMapIntensity, 2.0)
            : Math.max(material.userData.vrodosBaseEnvMapIntensity, 1.0);
    } else if (options.reflectionProfile === 'enhanced') {
        targetEnvMapIntensity = Math.max(material.userData.vrodosBaseEnvMapIntensity, 1.5);
    }

    if (options.environmentMap && typeof options.reflectionIntensityScale === 'number') {
        targetEnvMapIntensity *= options.reflectionIntensityScale;
    }

    if (typeof material.userData.vrodosMaterialRoleEnvMapCap === 'number') {
        targetEnvMapIntensity = Math.min(targetEnvMapIntensity, material.userData.vrodosMaterialRoleEnvMapCap);
    }

    return targetEnvMapIntensity;
}

if (typeof window !== 'undefined') {
    window.vrodosGetTargetEnvMapIntensity = vrodosGetTargetEnvMapIntensity;
}

function vrodosApplyHeadsetGlass(material, headsetProfile) {
    let source = material.userData.vrodosHeadsetGlassSource;
    if (!source && (!headsetProfile || !(material.transmission > 0))) return;

    if (!source) {
        source = material.userData.vrodosHeadsetGlassSource = {
            transmission: material.transmission,
            thickness: material.thickness,
            opacity: material.opacity,
            transparent: material.transparent,
            depthWrite: material.depthWrite,
            forceSinglePass: material.forceSinglePass,
            alphaTest: material.alphaTest
        };
    }
    const transmission = material.transmission;
    const transparent = material.transparent;
    const alphaTest = material.alphaTest;
    if (headsetProfile) {
        // Alpha-blended PBR glass retains tint/reflections without Three's
        // full-resolution, multisampled transmission capture for each XR eye.
        material.transmission = 0;
        material.thickness = 0;
        material.opacity = source.opacity * Math.max(0.12, 1 - source.transmission);
        material.transparent = true;
        material.depthWrite = false;
        material.forceSinglePass = true;
    } else {
        Object.assign(material, source);
        delete material.userData.vrodosHeadsetGlassSource;
    }
    if (material.transmission !== transmission || material.transparent !== transparent || material.alphaTest !== alphaTest) {
        material.needsUpdate = true;
    }
}

function vrodosEnhanceMeshMaterial(material, overrides, options) {
    if (!material) {
        return;
    }

    const dithering = material.dithering;
    const side = material.side;
    const emissiveMap = material.emissiveMap;

    const reflectionSource = options.reflectionSource || (options.environmentMap ? 'hdr' : 'none');
    const globalReflectionStrength = vrodosGetGlobalReflectionStrength(options);
    const reflectionsDisabled = globalReflectionStrength <= 0 || reflectionSource === 'none';
    const materialRole = vrodosResolveMaterialRole(material, overrides || {});
    const isTerrainMatte = materialRole === 'terrain-matte';
    material.userData = material.userData || {};
    vrodosApplyHeadsetGlass(material, options.headsetProfile === true);

    vrodosApplyTextureQuality(material.map, options, true);
    vrodosApplyTextureQuality(material.emissiveMap, options, true);
    vrodosApplyTextureQuality(material.aoMap, options, false);
    vrodosApplyTextureQuality(material.metalnessMap, options, false);
    vrodosApplyTextureQuality(material.roughnessMap, options, false);
    vrodosApplyTextureQuality(material.normalMap, options, false);

    material.dithering = options.renderQuality === 'high';

    if ((material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) && typeof material.envMap !== 'undefined') {
        if (typeof material.userData.vrodosBaseEnvMap === 'undefined') {
            material.userData.vrodosBaseEnvMap = material.envMap || null;
        }

        const targetEnvMap = options.environmentMap
            ? options.environmentMap
            : (reflectionsDisabled ? null : material.userData.vrodosBaseEnvMap);

        // Explicit material maps use their own rotation instead of Scene.environmentRotation.
        if (material.envMapRotation && options.hdriRotation !== undefined) {
            material.envMapRotation.y = options.hdriRotation;
        }
        if (material.envMap !== targetEnvMap) {
            material.envMap = targetEnvMap;
            material.needsUpdate = true;
        }
    }

    if (typeof material.envMapIntensity !== 'undefined') {
        material.envMapIntensity = vrodosGetTargetEnvMapIntensity(material, options);
    }

    if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial || material.isMeshPhongMaterial) {
        const reflectionShadowStrength = isTerrainMatte ? 0 : vrodosGetReflectionShadowStrength(options);
        if (!isTerrainMatte && (reflectionShadowStrength > 0 || globalReflectionStrength < 1 || material.userData.vrodosReflectionShadowPatched)) {
            vrodosInstallReflectionShadowPatch(material);
            material.userData.vrodosReflectionShadowUniform.value = reflectionShadowStrength;
            material.userData.vrodosReflectionGlobalUniform.value = globalReflectionStrength;
        } else if (isTerrainMatte && material.userData.vrodosReflectionShadowUniform) {
            material.userData.vrodosReflectionShadowUniform.value = 0;
        }
    }

    if (material.transparent && typeof material.alphaTest !== 'undefined') {
        material.alphaTest = Math.max(material.alphaTest || 0, 0.003);
    }

    if (typeof overrides.color !== 'undefined' && overrides.color !== null && overrides.color !== '' && material.color) {
        material.color.set(overrides.color);
    }

    if (typeof overrides.emissive !== 'undefined' && overrides.emissive !== null && overrides.emissive !== '' && material.emissive) {
        material.emissive.set(overrides.emissive);
    }

    if ((overrides.vrodosBakedLighting === true || material.userData.vrodosBakedLighting === true) && typeof material.emissiveIntensity !== 'undefined') {
        if (typeof material.userData.vrodosBaseEmissiveIntensity === 'undefined') {
            material.userData.vrodosBaseEmissiveIntensity = material.emissiveIntensity;
        }
        material.emissiveIntensity = material.userData.vrodosBaseEmissiveIntensity;
    } else if (overrides.vrodosReadableMedia === true && material.emissive && typeof material.emissiveIntensity !== 'undefined') {
        if (typeof material.userData.vrodosBaseEmissiveIntensity === 'undefined') {
            material.userData.vrodosBaseEmissiveIntensity = material.emissiveIntensity || 1;
        }
        material.emissive.set(0xffffff);
        if (material.map && typeof material.emissiveMap !== 'undefined') {
            material.emissiveMap = material.map;
        }
        material.emissiveIntensity = Math.max(material.userData.vrodosBaseEmissiveIntensity, 0.8);
        if (typeof material.roughness !== 'undefined') {
            material.roughness = 0.85;
        }
        if (typeof material.metalness !== 'undefined') {
            material.metalness = 0;
        }
    } else if (overrides.vrodosShadowReceiver === true && typeof material.emissiveIntensity !== 'undefined') {
        if (typeof material.userData.vrodosBaseEmissiveIntensity === 'undefined') {
            material.userData.vrodosBaseEmissiveIntensity = material.emissiveIntensity || 1;
        }
        material.emissiveIntensity = Math.min(material.userData.vrodosBaseEmissiveIntensity, 0.08);
    } else if (typeof overrides.emissiveIntensity !== 'undefined' && overrides.emissiveIntensity !== null && overrides.emissiveIntensity !== '' && typeof material.emissiveIntensity !== 'undefined') {
        material.emissiveIntensity = parseFloat(overrides.emissiveIntensity);
    } else if (options.renderQuality === 'high' && material.emissive && material.emissiveMap && typeof material.emissiveIntensity !== 'undefined') {
        if (typeof material.userData.vrodosBaseEmissiveIntensity === 'undefined') {
            material.userData.vrodosBaseEmissiveIntensity = material.emissiveIntensity || 1;
        }
        material.emissiveIntensity = Math.max(material.userData.vrodosBaseEmissiveIntensity, 1.05);
    } else if (typeof material.emissiveIntensity !== 'undefined' && typeof material.userData.vrodosBaseEmissiveIntensity !== 'undefined') {
        material.emissiveIntensity = material.userData.vrodosBaseEmissiveIntensity;
    }

    if (typeof overrides.roughness !== 'undefined' && overrides.roughness !== null && overrides.roughness !== '' && typeof material.roughness !== 'undefined') {
        material.roughness = parseFloat(overrides.roughness);
    }

    if (typeof overrides.metalness !== 'undefined' && overrides.metalness !== null && overrides.metalness !== '' && typeof material.metalness !== 'undefined') {
        material.metalness = parseFloat(overrides.metalness);
    }

    if (options.renderQuality === 'high') {
        // Baked AO strength is authored material data, independent of screen-space AO.
        if (typeof material.normalScale !== 'undefined' && material.normalMap && material.normalScale) {
            if (!material.userData.vrodosBaseNormalScale && typeof material.normalScale.clone === 'function') {
                material.userData.vrodosBaseNormalScale = material.normalScale.clone();
            }

            if (material.userData.vrodosBaseNormalScale && typeof material.normalScale.copy === 'function') {
                let normalBoost = 1.0;
                switch (options.ambientOcclusionPreset) {
                    case 'soft':
                        normalBoost = 1.02;
                        break;
                    case 'strong':
                        normalBoost = 1.08;
                        break;
                    case 'off':
                        normalBoost = 1.0;
                        break;
                    default:
                        normalBoost = 1.05;
                        break;
                }
                material.normalScale.copy(material.userData.vrodosBaseNormalScale).multiplyScalar(normalBoost);
            }
        }
    } else {
        if (typeof material.normalScale !== 'undefined' && material.userData.vrodosBaseNormalScale && typeof material.normalScale.copy === 'function') {
            material.normalScale.copy(material.userData.vrodosBaseNormalScale);
        }
    }

    vrodosApplyMaterialRole(material, overrides || {});
    vrodosApplyShadowCastingSide(material);
    if (material.userData && material.userData.vrodosMaterialRole === 'terrain-matte' && vrodosCanUseTerrainSoftShadowPatch(material)) {
        vrodosInstallTerrainSoftShadowPatch(material);
        material.userData.vrodosTerrainShadowLiftUniform.value = vrodosGetTerrainSoftShadowLiftStrength();
        material.userData.vrodosTerrainShadowTargetUniform.value = vrodosGetTerrainSoftShadowNumber(
            'terrainSoftShadowTarget',
            'vrodos_debug_terrain_soft_shadow_target',
            VRODOS_TERRAIN_SOFT_SHADOW_TARGET,
            0.75,
            1.0
        );
        material.userData.vrodosTerrainShadowGapStartUniform.value = vrodosGetTerrainSoftShadowNumber(
            'terrainSoftShadowGapStart',
            'vrodos_debug_terrain_soft_shadow_gap_start',
            VRODOS_TERRAIN_SOFT_SHADOW_GAP_START,
            0,
            0.02
        );
        material.userData.vrodosTerrainShadowGapEndUniform.value = vrodosGetTerrainSoftShadowNumber(
            'terrainSoftShadowGapEnd',
            'vrodos_debug_terrain_soft_shadow_gap_end',
            VRODOS_TERRAIN_SOFT_SHADOW_GAP_END,
            0.0001,
            0.05
        );
    } else if (material.userData && material.userData.vrodosTerrainShadowLiftUniform) {
        material.userData.vrodosTerrainShadowLiftUniform.value = 0;
    }
    // Video sRGB decoding is a shader define in Three r185, unlike ordinary
    // image texture decoding. Keep it per material because textures are shared.
    const videoDecode = (material.map?.isVideoTexture && material.map.colorSpace === THREE.SRGBColorSpace ? 1 : 0) |
        (material.emissiveMap?.isVideoTexture && material.emissiveMap.colorSpace === THREE.SRGBColorSpace ? 2 : 0);
    const previousVideoDecode = material.userData.vrodosVideoDecode || 0;
    material.userData.vrodosVideoDecode = videoDecode;
    // Uniform-only changes do not invalidate Three's program selection. Patch
    // installers and env-map changes above own their own invalidation.
    if (material.dithering !== dithering || material.side !== side || material.emissiveMap !== emissiveMap || videoDecode !== previousVideoDecode) {
        material.needsUpdate = true;
    }
}


// Shader factory functions are now in separate files:
// vrodos_shaders_bloom.js, vrodos_shaders_sao.js, vrodos_shaders_fxaa.js,
// vrodos_shaders_taa.js, vrodos_shaders_ssr.js, vrodos_shaders_composite.js

VRODOSMaster.NAVMESH_DEFAULTS = VRODOS_NAVMESH_DEFAULTS;
VRODOSMaster.clamp = vrodosClamp;
VRODOSMaster.createHiddenNavmeshMaterial = vrodosCreateHiddenNavmeshMaterial;
VRODOSMaster.applyTextureQuality = vrodosApplyTextureQuality;
VRODOSMaster.getExplicitMaterialOverrides = vrodosGetExplicitMaterialOverrides;
VRODOSMaster.enhanceMeshMaterial = vrodosEnhanceMeshMaterial;

// --- END OF FILE --- (shader exports are in their respective shader files)
