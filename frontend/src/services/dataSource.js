/**
 * Single switch between built-in sample data and the real REST API.
 * Sample data is ON unless VITE_USE_SAMPLE_DATA is explicitly "false".
 */
export const USE_SAMPLE_DATA = import.meta.env.VITE_USE_SAMPLE_DATA !== 'false'
