//! Experimental CPU benchmark. Loads exactly the OR-Tools library used by Python.
use std::{env, error::Error, ffi::{c_char, c_int, c_void, CStr, CString}, fs,
          hint::black_box, path::Path, time::Instant};

#[cfg_attr(target_os = "linux", link(name = "dl"))]
unsafe extern "C" {
    fn dlopen(path: *const c_char, flags: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
    fn dlerror() -> *const c_char;
    fn free(ptr: *mut c_void);
}
type Solve = unsafe extern "C" fn(*const c_void, c_int, *const c_void, c_int,
                                  *mut *mut c_void, *mut c_int);
struct Response(*mut c_void);
impl Drop for Response {
    fn drop(&mut self) { unsafe { free(self.0); } }
}

fn solver(args: &[String]) -> Result<(), Box<dyn Error>> {
    let model = fs::read(&args[0])?;
    let params = fs::read(&args[1])?;
    let repeats: usize = args[3].parse()?;
    if repeats == 0 { return Err("repeats must be positive".into()); }
    let model_len = c_int::try_from(model.len())?;
    let params_len = c_int::try_from(params.len())?;
    let path = CString::new(env::var("ORTOOLS_LIB_PATH")?)?;
    // RTLD_NOW; the library remains loaded until the short-lived process exits.
    let handle = unsafe { dlopen(path.as_ptr(), 2) };
    if handle.is_null() {
        let detail = unsafe { CStr::from_ptr(dlerror()) }.to_string_lossy();
        return Err(format!("dlopen: {detail}").into());
    }
    let symbol = CString::new("SolveCpModelWithParameters")?;
    let ptr = unsafe { dlsym(handle, symbol.as_ptr()) };
    if ptr.is_null() { return Err("OR-Tools CP-SAT C API symbol missing".into()); }
    let solve: Solve = unsafe { std::mem::transmute(ptr) };
    let mut samples = Vec::new();
    for i in 0..repeats {
        let mut raw = std::ptr::null_mut();
        let mut len = 0;
        let start = Instant::now();
        unsafe { solve(model.as_ptr().cast(), model_len, params.as_ptr().cast(),
                       params_len, &mut raw, &mut len); }
        samples.push(start.elapsed().as_secs_f64());
        let response = Response(raw);
        if response.0.is_null() || len <= 0 { return Err("empty CP-SAT response".into()); }
        let bytes = unsafe { std::slice::from_raw_parts(response.0.cast::<u8>(), len as usize) };
        fs::write(format!("{}-{i}.bin", args[2]), bytes)?;
    }
    println!("{{\"seconds\":{samples:?}}}");
    Ok(())
}

#[derive(Debug, PartialEq)]
struct Point { slot: i64, etu: i64, fee: i64 }
type Segment = [i64; 6];
fn split(run: &[Point], tol: i64, out: &mut Vec<Segment>) {
    let a = &run[0];
    let b = &run[run.len() - 1];
    if run.len() == 1 { out.push([a.slot, a.slot, a.etu, 0, a.fee, a.fee]); return; }
    let error = |p: &Point| (p.fee as f64 - (a.fee as f64 +
        ((b.fee-a.fee)*(p.slot-a.slot)) as f64 / (b.slot-a.slot) as f64)).abs();
    // Python max() selects the first value on a tie.
    let mut worst = 0;
    for i in 1..run.len() { if error(&run[i]) > error(&run[worst]) { worst = i; } }
    if error(&run[worst]) <= tol as f64 {
        out.push([a.slot, b.slot, a.etu, run[1].etu-a.etu, a.fee, b.fee]);
    } else {
        let i = worst.clamp(1, run.len()-1);
        split(&run[..i], tol, out);
        split(&run[i..], tol, out);
    }
}
fn segments(points: &[Point], tol: i64) -> Vec<Segment> {
    let mut out = Vec::new();
    let mut k = 0;
    while k < points.len() {
        let a = k;
        let mut b = k;
        while b+1 < points.len() && points[b+1].slot == points[b].slot+1 {
            let de = points[b+1].etu-points[b].etu;
            if de != 0 && de != 1 { break; }
            if b > a && (de != points[a+1].etu-points[a].etu ||
                ((points[b+1].fee-points[b].fee)-(points[b].fee-points[b-1].fee)).abs() > tol) { break; }
            b += 1;
        }
        split(&points[a..=b], tol, &mut out);
        k = b+1;
    }
    out
}
fn word(input: &mut &[u8]) -> Result<i64, Box<dyn Error>> {
    if input.len() < 8 { return Err("truncated input".into()); }
    let v = i64::from_le_bytes(input[..8].try_into()?);
    *input = &input[8..];
    Ok(v)
}
fn segmentation(args: &[String]) -> Result<(), Box<dyn Error>> {
    let bytes = fs::read(&args[0])?;
    let mut input = bytes.as_slice();
    let n = usize::try_from(word(&mut input)?)?;
    let mut rows = Vec::new();
    for _ in 0..n {
        let tol = word(&mut input)?;
        let len = usize::try_from(word(&mut input)?)?;
        if len > input.len()/24 || tol < 0 { return Err("invalid row".into()); }
        let mut points = Vec::with_capacity(len);
        for _ in 0..len { points.push(Point { slot: word(&mut input)?, etu: word(&mut input)?, fee: word(&mut input)? }); }
        if points.windows(2).any(|p| p[0].slot >= p[1].slot) { return Err("slots must increase".into()); }
        rows.push((tol, points));
    }
    if !input.is_empty() { return Err("trailing input".into()); }
    let repeats: usize = args[2].parse()?;
    if repeats == 0 { return Err("repeats must be positive".into()); }
    let mut samples = Vec::new();
    let mut results = Vec::new();
    for _ in 0..repeats {
        let start = Instant::now();
        results = rows.iter().map(|(tol, row)| segments(black_box(row), *tol)).collect::<Vec<_>>();
        black_box(&results);
        samples.push(start.elapsed().as_secs_f64());
    }
    let mut output = Vec::new();
    output.extend_from_slice(&(results.len() as i64).to_le_bytes());
    for row in results {
        output.extend_from_slice(&(row.len() as i64).to_le_bytes());
        for segment in row { for v in segment { output.extend_from_slice(&v.to_le_bytes()); } }
    }
    fs::write(Path::new(&args[1]), output)?;
    println!("{{\"seconds\":{samples:?}}}");
    Ok(())
}
fn main() -> Result<(), Box<dyn Error>> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    match args.first().map(String::as_str) {
        Some("solve") if args.len() == 5 => solver(&args[1..]),
        Some("segments") if args.len() == 4 => segmentation(&args[1..]),
        _ => Err("usage: solve MODEL PARAMS OUT_PREFIX REPEATS | segments INPUT OUTPUT REPEATS".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn boundaries_and_curvature() {
        let p = |slot, etu, fee| Point { slot, etu, fee };
        assert!(segments(&[], 0).is_empty());
        assert_eq!(segments(&[p(0, 4, 2)], 0), vec![[0,0,4,0,2,2]]);
        assert_eq!(segments(&[p(0,4,2),p(1,5,4),p(3,7,8)], 0), vec![[0,1,4,1,2,4],[3,3,7,0,8,8]]);
        assert_eq!(segments(&[p(0,4,0),p(1,5,1),p(2,6,4)], 10), vec![[0,2,4,1,0,4]]);
        assert_eq!(segments(&[p(0,4,0),p(1,5,1),p(2,6,4)], 0), vec![[0,1,4,1,0,1],[2,2,6,0,4,4]]);
    }
    #[test]
    fn malformed_word() { assert!(word(&mut &b"short"[..]).is_err()); }
}
