FROM nginx:1.30.8-alpine
COPY *.template /etc/nginx/site/
COPY site.sh /usr/local/bin/site
RUN chmod 755 /usr/local/bin/site
ENTRYPOINT ["/usr/local/bin/site"]
CMD ["start"]
