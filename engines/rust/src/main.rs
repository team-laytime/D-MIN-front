use dmin_rust_engine::{
    input::Request,
    model::Model,
    prepare::prepare,
    service::{self, Options},
};
use std::{
    env, fs,
    io::{self, Read, Write},
    path::PathBuf,
};
fn run() -> std::result::Result<(), String> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    let command = args.first().map(String::as_str).unwrap_or("help");
    if command == "serve" {
        let bind = if args.len() == 3 && args[1] == "--bind" {
            args[2].as_str()
        } else if args.len() == 1 {
            "127.0.0.1:8003"
        } else {
            return Err("usage: serve [--bind 127.0.0.1:8003]".into());
        };
        return dmin_rust_engine::http::serve(bind, Options::default());
    }
    let mut input = None;
    let mut output = None;
    let mut opts = Options::default();
    let (mut tanks, mut soft) = (false, false);
    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--input" => {
                i += 1;
                input = Some(args.get(i).ok_or("missing input path")?.clone())
            }
            "--output" => {
                i += 1;
                output = Some(PathBuf::from(args.get(i).ok_or("missing output path")?))
            }
            "--deterministic-time" => {
                i += 1;
                opts.deterministic_time = Some(
                    args.get(i)
                        .ok_or("missing limit")?
                        .parse::<f64>()
                        .map_err(|e| e.to_string())?,
                );
            }
            "--seed" => {
                i += 1;
                opts.seed = Some(
                    args.get(i)
                        .ok_or("missing seed")?
                        .parse::<i32>()
                        .map_err(|e| e.to_string())?,
                );
            }
            "--disable-fee-callback" => opts.disable_fee_callback = true,
            "--with-tanks" => tanks = true,
            "--soft-requirements" => soft = true,
            x => return Err(format!("unknown flag: {x}")),
        }
        i += 1;
    }
    if !["solve", "prepare", "model"].contains(&command) {
        eprintln!("dmin-rust-engine solve|prepare|model --input REQUEST.json --output RESULT [--with-tanks] [--soft-requirements] [--seed N] [--deterministic-time N]");
        return Ok(());
    }
    let text = if let Some(path) = input {
        fs::read_to_string(path).map_err(|e| e.to_string())?
    } else {
        let mut text = String::new();
        io::stdin()
            .read_to_string(&mut text)
            .map_err(|e| e.to_string())?;
        text
    };
    let body = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    if command != "solve" {
        dmin_rust_engine::input::validate_body(&body)?;
    }
    let bytes = if command == "solve" {
        let (status, result) = service::solve(body, &opts);
        if status != 200 {
            eprintln!("HTTP {status}");
        }
        serde_json::to_vec_pretty(&result).map_err(|e| e.to_string())?
    } else {
        let req: Request = serde_json::from_value(body).map_err(|e| e.to_string())?;
        let c = prepare(req)?;
        if command == "prepare" {
            serde_json::to_vec(&c).map_err(|e| e.to_string())?
        } else {
            let m = Model::new(&c, tanks, tanks, soft)?;
            use prost::Message;
            m.b.proto.encode_to_vec()
        }
    };
    if let Some(path) = output {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?
        }
        fs::write(path, bytes).map_err(|e| e.to_string())?
    } else {
        io::stdout().write_all(&bytes).map_err(|e| e.to_string())?;
    }
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1)
    }
}
