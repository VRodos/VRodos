<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/** Editor and compiler use the same planar geometry in authored X/Z metres. */
final class VRodos_Excavation_Grid {
	private const EPS = 1e-8;

	private static function side( array $a, array $b, array $p ): int {
		$dx = $b[0] - $a[0];
		$dz = $b[1] - $a[1];
		$cross = $dx * ( $p[1] - $a[1] ) - $dz * ( $p[0] - $a[0] );
		return abs( $cross ) <= self::EPS * hypot( $dx, $dz ) ? 0 : ( $cross <=> 0 );
	}

	private static function on_segment( array $a, array $b, array $p ): bool {
		return 0 === self::side( $a, $b, $p )
			&& $p[0] >= min( $a[0], $b[0] ) - self::EPS && $p[0] <= max( $a[0], $b[0] ) + self::EPS
			&& $p[1] >= min( $a[1], $b[1] ) - self::EPS && $p[1] <= max( $a[1], $b[1] ) + self::EPS;
	}

	private static function cross( array $a, array $b, array $c, array $d ): bool {
		return self::side( $a, $b, $c ) * self::side( $a, $b, $d ) < 0
			&& self::side( $c, $d, $a ) * self::side( $c, $d, $b ) < 0;
	}

	private static function cuts( array $vertices, float $z ): array {
		$cuts = [];
		$a = end( $vertices );
		foreach ( $vertices as $b ) {
			if ( ( $a[1] > $z ) !== ( $b[1] > $z ) ) {
				$cuts[] = $a[0] + ( $z - $a[1] ) * ( $b[0] - $a[0] ) / ( $b[1] - $a[1] );
			}
			$a = $b;
		}
		sort( $cuts, SORT_NUMERIC );
		return $cuts;
	}

	private static function validate_ring( array $v ): void {
		$n = count( $v );
		$has_turn = false;
		for ( $i = 0; $i < $n; ++$i ) {
			$a = $v[$i];
			$b = $v[( $i + 1 ) % $n];
			$c = $v[( $i + 2 ) % $n];
			if ( $a === $b || self::on_segment( $a, $b, $c ) || self::on_segment( $b, $c, $a ) ) {
				throw new InvalidArgumentException( 'Remove repeated vertices or a doubled-back edge.' );
			}
			$has_turn = $has_turn || 0 !== self::side( $a, $b, $c );
			for ( $j = $i + 2; $j < $n; ++$j ) {
				if ( 0 === $i && $n - 1 === $j ) continue;
				$p = $v[$j];
				$q = $v[( $j + 1 ) % $n];
				if ( self::cross( $a, $b, $p, $q ) || self::on_segment( $a, $b, $p ) || self::on_segment( $a, $b, $q )
					|| self::on_segment( $p, $q, $a ) || self::on_segment( $p, $q, $b ) ) {
					throw new InvalidArgumentException( 'The outline intersects itself.' );
				}
			}
		}
		if ( ! $has_turn ) throw new InvalidArgumentException( 'The outline must enclose an area.' );
	}

	private static function overlaps( array $left, array $right ): bool {
		$a = end( $left );
		foreach ( $left as $b ) {
			$c = end( $right );
			foreach ( $right as $d ) {
				if ( self::cross( $a, $b, $c, $d ) ) return true;
				$c = $d;
			}
			$a = $b;
		}
		// With no crossing edges, the order of the interior spans is constant between vertex heights.
		$heights = array_merge( array_column( $left, 1 ), array_column( $right, 1 ) );
		sort( $heights, SORT_NUMERIC );
		for ( $i = 1, $n = count( $heights ); $i < $n; ++$i ) {
			if ( $heights[$i] === $heights[$i - 1] ) continue;
			$z = ( $heights[$i] + $heights[$i - 1] ) / 2;
			$l = self::cuts( $left, $z );
			$r = self::cuts( $right, $z );
			for ( $j = 0, $k = 0; $j < count( $l ) && $k < count( $r ); ) {
				if ( min( $l[$j + 1], $r[$k + 1] ) - max( $l[$j], $r[$k] ) > self::EPS ) return true;
				if ( $l[$j + 1] < $r[$k + 1] ) $j += 2;
				else $k += 2;
			}
		}
		return false;
	}

	public static function normalize( $areas ): array {
		if ( ! is_array( $areas ) || ! array_is_list( $areas ) ) throw new InvalidArgumentException( 'Expected a list of grid areas.' );
		$result = [];
		$names = [];
		$bounds = [];
		foreach ( $areas as $area ) {
			$id = $area['id'] ?? '';
			$name = sanitize_text_field( $area['name'] ?? '' );
			if ( ! is_string( $id ) || ! preg_match( '/^[a-zA-Z0-9_-]{1,96}$/D', $id ) || isset( $result[$id] ) ) {
				throw new InvalidArgumentException( 'Each grid area needs a unique ID.' );
			}
			if ( '' === $name || isset( $names[$name] ) ) throw new InvalidArgumentException( 'Give each grid area a unique name.' );
			$vertices = $area['vertices'] ?? null;
			if ( ! is_array( $vertices ) || ! array_is_list( $vertices ) || count( $vertices ) < 3 ) {
				throw new InvalidArgumentException( 'Place at least three vertices.' );
			}
			foreach ( $vertices as &$v ) {
				if ( ! is_array( $v ) || ! array_is_list( $v ) || 2 !== count( $v ) || ! is_numeric( $v[0] ) || ! is_numeric( $v[1] )
					|| ! is_finite( (float) $v[0] ) || ! is_finite( (float) $v[1] ) ) throw new InvalidArgumentException( 'Invalid grid coordinates.' );
				$v = [ round( (float) $v[0], 4 ), round( (float) $v[1], 4 ) ];
			}
			unset( $v );
			self::validate_ring( $vertices );
			// Cache each rounded footprint once. Touching edges are allowed.
			$x = array_column( $vertices, 0 );
			$z = array_column( $vertices, 1 );
			$min_x = min( $x );
			$max_x = max( $x );
			$min_z = min( $z );
			$max_z = max( $z );
			foreach ( $bounds as $key => [ $left, $right, $top, $bottom ] ) {
				if ( $max_x <= $left || $right <= $min_x || $max_z <= $top || $bottom <= $min_z ) continue;
				if ( self::overlaps( $vertices, $result[$key]['vertices'] ) ) {
					throw new InvalidArgumentException( $name . ' overlaps ' . $result[$key]['name'] . '.' );
				}
			}
			$bounds[$id] = [ $min_x, $max_x, $min_z, $max_z ];
			$names[$name] = true;
			$result[$id] = compact( 'id', 'name', 'vertices' );
		}
		return array_values( $result );
	}

	/** Publish the X/Z footprint for previews and interior candidates for teleporting. */
	public static function destinations( array $areas ): array {
		return array_map( static function ( array $area ): array {
			$vertices = $area['vertices'];
			$depths   = array_column( $vertices, 1 );
			$min_z    = min( $depths );
			$depth    = max( $depths ) - $min_z;
			$spans    = [];
			foreach ( [ 0.5, 0.25, 0.75 ] as $fraction ) {
				$z    = $min_z + $depth * $fraction;
				$cuts = self::cuts( $vertices, $z );
				for ( $i = 0, $count = count( $cuts ); $i + 1 < $count; $i += 2 ) {
					$width = $cuts[$i + 1] - $cuts[$i];
					if ( $width > self::EPS ) {
						$spans[] = [ $cuts[$i], $z, $width ];
					}
				}
			}
			usort( $spans, static fn( array $a, array $b ): int => $b[2] <=> $a[2] );
			$points = [];
			foreach ( array_slice( $spans, 0, 4 ) as [ $x, $z, $width ] ) {
				foreach ( [ 0.5, 0.25, 0.75 ] as $fraction ) {
					$points[] = [ $x + $width * $fraction, $z ];
				}
			}
			return [ 'name' => $area['name'], 'points' => $points, 'vertices' => $vertices ];
		}, $areas );
	}

	public static function location( array $areas, ?array $point ): string {
		if ( ! $areas || null === $point ) return '';
		$p = [ $point[0], $point[2] ];
		$names = [];
		foreach ( $areas as $area ) {
			$v = $area['vertices'];
			$a = end( $v );
			foreach ( $v as $b ) {
				if ( self::on_segment( $a, $b, $p ) ) {
					$names[] = $area['name'];
					continue 2;
				}
				$a = $b;
			}
			$cuts = self::cuts( $v, $p[1] );
			foreach ( $cuts as $i => $x ) {
				if ( $x > $p[0] ) {
					if ( $i % 2 ) $names[] = $area['name'];
					break;
				}
			}
		}
		if ( ! $names ) return 'Εκτός κανάβου';
		return count( $names ) === 1 ? $names[0] : 'Στο όριο ' . implode( ' / ', $names );
	}
}
