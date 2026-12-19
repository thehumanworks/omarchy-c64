source /usr/share/omarchy/default/bashrc
export PS1='\[\e[1;34m\]\w \[\e[1;32m\]❯\[\e[0m\] '
alias ls='ls --color=auto'
fastfetch() {
  if (( COLUMNS < 40 )); then
    command fastfetch --logo none "$@"
  else
    command fastfetch "$@"
  fi
}
printf '\e[2J\e[H'
fastfetch
printf '\nTry \e[36momarchy theme list\e[m or \e[36mcat README\e[m\n\n'
echo shell >/dev/ttyS1
